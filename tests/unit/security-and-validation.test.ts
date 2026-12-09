import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { mapFsErrorToAvailability } from '@main/adapters/filesystem';
import { createSafeShellAdapter } from '@main/adapters/shell';
import { AppError, isTrustedSenderUrl, toApiError } from '@main/security';
import {
  isAllowedHttpUrl,
  isBlockedExecutablePath,
} from '@shared/constants';
import {
  createProjectSchema,
  createResourceSchema,
  updateProjectSchema,
} from '@shared/schemas';

describe('Security URL & Executable Validation', () => {
  it('allows only valid http/https URLs', () => {
    expect(isAllowedHttpUrl('https://github.com/example/repo')).toBe(true);
    expect(isAllowedHttpUrl('http://localhost:3000/docs')).toBe(true);
    expect(isAllowedHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedHttpUrl('file:///C:/Windows/System32/cmd.exe')).toBe(false);
    expect(isAllowedHttpUrl('ftp://example.com/file')).toBe(false);
    expect(isAllowedHttpUrl('not a url')).toBe(false);
    expect(isAllowedHttpUrl('')).toBe(false);
  });

  it('blocks dangerous executable and script extensions case-insensitively', () => {
    expect(isBlockedExecutablePath('C:\\Tools\\setup.exe')).toBe(true);
    expect(isBlockedExecutablePath('C:\\Scripts\\run.BAT')).toBe(true);
    expect(isBlockedExecutablePath('C:\\Scripts\\deploy.ps1')).toBe(true);
    expect(isBlockedExecutablePath('C:\\Desktop\\shortcut.lnk')).toBe(true);
    expect(isBlockedExecutablePath('C:\\Temp\\macro.vbs')).toBe(true);
    expect(isBlockedExecutablePath('C:\\Projects\\docs\\DESIGN.md')).toBe(false);
    expect(isBlockedExecutablePath('C:\\Projects\\app.code-workspace')).toBe(false);
    expect(isBlockedExecutablePath('C:\\Projects\\finance-app')).toBe(false);
  });

  it('validates trusted IPC sender URLs strictly', () => {
    const rendererDistDir = path.resolve('C:/app/dist/renderer');
    const config = {
      rendererDistDir,
      devServerUrl: 'http://127.0.0.1:5173',
    };

    expect(
      isTrustedSenderUrl('file:///C:/app/dist/renderer/index.html', config),
    ).toBe(true);
    expect(isTrustedSenderUrl('http://127.0.0.1:5173/', config)).toBe(true);
    expect(isTrustedSenderUrl('https://evil.example.com/', config)).toBe(false);
    expect(
      isTrustedSenderUrl('file:///C:/Windows/System32/index.html', config),
    ).toBe(false);
    expect(isTrustedSenderUrl(null, config)).toBe(false);
  });
});

describe('Zod Schemas for Project & Resource', () => {
  const validProjectId = '11111111-1111-4111-8111-111111111111';

  it('validates project input and rejects invalid date ranges', () => {
    const valid = createProjectSchema.safeParse({
      name: '  Dự án Tài chính  ',
      status: 'IN_PROGRESS',
      startDate: '2026-12-01',
      dueDate: '2026-12-31',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.name).toBe('Dự án Tài chính');
    }

    const emptyName = createProjectSchema.safeParse({ name: '   ' });
    expect(emptyName.success).toBe(false);

    const badDates = createProjectSchema.safeParse({
      name: 'App',
      startDate: '2026-12-20',
      dueDate: '2026-12-10',
    });
    expect(badDates.success).toBe(false);

    const invalidCalendarDate = updateProjectSchema.safeParse({
      id: validProjectId,
      dueDate: '2026-02-30',
    });
    expect(invalidCalendarDate.success).toBe(false);
  });

  it('rejects unsafe URLs and executable files in createResourceSchema', () => {
    const badUrl = createResourceSchema.safeParse({
      projectId: validProjectId,
      name: 'Malicious',
      type: 'URL',
      target: 'javascript:alert(1)',
    });
    expect(badUrl.success).toBe(false);

    const blockedFile = createResourceSchema.safeParse({
      projectId: validProjectId,
      name: 'Script',
      type: 'FILE',
      target: 'C:\\Projects\\run.ps1',
    });
    expect(blockedFile.success).toBe(false);

    const safeFolder = createResourceSchema.safeParse({
      projectId: validProjectId,
      name: 'Thư mục Dự án',
      type: 'FOLDER',
      target: 'C:\\Projects\\Dự án Tiếng Việt\\frontend',
    });
    expect(safeFolder.success).toBe(true);
  });
});

describe('Filesystem & Shell Adapters Safety', () => {
  it('maps filesystem error codes to ResourceAvailability', () => {
    expect(mapFsErrorToAvailability({ code: 'ENOENT' })).toBe('MISSING');
    expect(mapFsErrorToAvailability({ code: 'ENOTDIR' })).toBe('MISSING');
    expect(mapFsErrorToAvailability({ code: 'EACCES' })).toBe('INACCESSIBLE');
    expect(mapFsErrorToAvailability({ code: 'EPERM' })).toBe('INACCESSIBLE');
    expect(mapFsErrorToAvailability({ code: 'EINVAL' })).toBe('UNKNOWN');
  });

  it('enforces executable and URL guards in ShellAdapter', async () => {
    const mockElectronShell = {
      openPath: vi.fn(async () => ''),
      showItemInFolder: vi.fn(),
      openExternal: vi.fn(async () => undefined),
    };
    const adapter = createSafeShellAdapter(mockElectronShell);

    await expect(
      adapter.openLocalPath('C:\\Tools\\installer.exe', 'FILE'),
    ).rejects.toMatchObject({ code: 'UNSAFE_TARGET' });
    expect(mockElectronShell.openPath).not.toHaveBeenCalled();

    await expect(
      adapter.openExternalUrl('file:///C:/secret.txt'),
    ).rejects.toMatchObject({ code: 'UNSAFE_TARGET' });
    expect(mockElectronShell.openExternal).not.toHaveBeenCalled();

    await adapter.openLocalPath('C:\\Projects\\docs\\DESIGN.md', 'FILE');
    expect(mockElectronShell.openPath).toHaveBeenCalledWith(
      'C:\\Projects\\docs\\DESIGN.md',
    );

    mockElectronShell.openPath.mockResolvedValueOnce('Failed to open path');
    await expect(
      adapter.openLocalPath('C:\\Projects\\docs\\DESIGN.md', 'FILE'),
    ).rejects.toMatchObject({ code: 'OPEN_FAILED' });
  });

  it('never leaks raw Error stack traces through toApiError', () => {
    const err = new Error('SQLITE_CONSTRAINT: sensitive/path/db.sqlite');
    const apiErr = toApiError(err);
    expect(apiErr.code).toBe('INTERNAL_ERROR');
    expect(apiErr.message).not.toContain('SQLITE_CONSTRAINT');

    const appErr = new AppError('NOT_FOUND', 'Không tìm thấy');
    expect(toApiError(appErr)).toEqual({
      code: 'NOT_FOUND',
      message: 'Không tìm thấy',
    });
  });
});
