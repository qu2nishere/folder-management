import { describe, expect, it } from 'vitest';
import {
  buildSafeLaunchArgs,
  suggestAppNameFromExecutable,
} from '@main/adapters/launcher';
import {
  createExternalAppSchema,
  isValidWindowsAppExecutable,
  openWithAppSchema,
} from '@shared/schemas';

describe('External Apps — Security & Schema Validation', () => {
  it('accepts .exe executables and blocks scripts or batch files', () => {
    expect(isValidWindowsAppExecutable('C:\\Program Files\\VS Code\\Code.exe')).toBe(true);
    expect(isValidWindowsAppExecutable('C:\\Tools\\EDITOR.EXE')).toBe(true);

    expect(isValidWindowsAppExecutable('C:\\Scripts\\run.bat')).toBe(false);
    expect(isValidWindowsAppExecutable('C:\\Scripts\\run.cmd')).toBe(false);
    expect(isValidWindowsAppExecutable('C:\\Scripts\\evil.ps1')).toBe(false);
    expect(isValidWindowsAppExecutable('C:\\Scripts\\shortcut.lnk')).toBe(false);
    expect(isValidWindowsAppExecutable('')).toBe(false);
  });

  it('validates createExternalAppSchema and rejects non-.exe paths', () => {
    const valid = createExternalAppSchema.parse({
      name: '  Custom Editor  ',
      executablePath: 'C:\\Tools\\custom.exe',
    });
    expect(valid.name).toBe('Custom Editor');
    expect(valid.supportsFolder).toBe(true);
    expect(valid.supportsFile).toBe(true);

    expect(() =>
      createExternalAppSchema.parse({
        name: 'Bad Script',
        executablePath: 'C:\\Tools\\bad.ps1',
      }),
    ).toThrow();
  });

  it('requires exactly one target (projectId OR resourceId) in openWithAppSchema', () => {
    const validProject = openWithAppSchema.parse({
      appId: 'detected:vscode',
      projectId: '11111111-1111-4111-8111-111111111111',
    });
    expect(validProject.projectId).toBe('11111111-1111-4111-8111-111111111111');

    expect(() =>
      openWithAppSchema.parse({
        appId: 'detected:vscode',
      }),
    ).toThrow();

    expect(() =>
      openWithAppSchema.parse({
        appId: 'detected:vscode',
        projectId: '11111111-1111-4111-8111-111111111111',
        resourceId: '22222222-2222-4222-8222-222222222222',
      }),
    ).toThrow();
  });

  it('builds safe spawn argv for Windows Terminal vs editors/IDEs', () => {
    expect(
      buildSafeLaunchArgs(
        'C:\\Users\\A\\AppData\\Local\\Microsoft\\WindowsApps\\wt.exe',
        'C:\\Work\\My Project',
        'folder',
      ),
    ).toEqual(['-d', 'C:\\Work\\My Project']);

    expect(
      buildSafeLaunchArgs(
        'C:\\Users\\A\\AppData\\Local\\Microsoft\\WindowsApps\\wt.exe',
        'C:\\Work\\My Project\\README.md',
        'file',
      ),
    ).toEqual(['-d', 'C:\\Work\\My Project']);

    expect(
      buildSafeLaunchArgs(
        'C:\\Users\\A\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe',
        'C:\\Work\\My Project',
        'folder',
      ),
    ).toEqual(['C:\\Work\\My Project']);
  });

  it('derives clean display names from executable filenames', () => {
    expect(suggestAppNameFromExecutable('C:\\Tools\\sublime_text.exe')).toBe(
      'sublime text',
    );
    expect(suggestAppNameFromExecutable('C:\\Apps\\Antigravity-IDE.exe')).toBe(
      'Antigravity IDE',
    );
  });
});
