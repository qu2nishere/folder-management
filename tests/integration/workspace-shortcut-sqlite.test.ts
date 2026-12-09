import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkLocalPathAvailability,
  type FilesystemAdapter,
} from '@main/adapters/filesystem';
import { createSafeShellAdapter } from '@main/adapters/shell';
import type { GlobalShortcutAdapter } from '@main/adapters/shortcut';
import { DatabaseContext } from '@main/database';
import {
  ProjectRepository,
  ResourceRepository,
  SettingsRepository,
} from '@main/repositories';
import {
  ProjectService,
  ResourceService,
  SettingsService,
} from '@main/services';

describe('SQLite Integration — Phase 5 Workspace Launcher & Global Shortcut Conflict', () => {
  let tempRoot: string;
  let dbPath: string;
  let migrationsDir: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-p5-'));
    dbPath = path.join(tempRoot, 'test-p5.sqlite');
    migrationsDir = path.resolve(process.cwd(), 'src/main/database/migrations');
  });

  afterEach(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('opens valid workspace resources even when another selected resource is missing, and saves workspace selection', async () => {
    const ctx = new DatabaseContext(dbPath, { migrationsDir });
    const projectRepo = new ProjectRepository(ctx);
    const resourceRepo = new ResourceRepository(ctx);

    const fsAdapter: FilesystemAdapter = {
      checkPath: checkLocalPathAvailability,
      pickPath: vi.fn(async () => ({ canceled: true, path: null })),
    };
    const mockShell = {
      openPath: vi.fn(async () => ''),
      showItemInFolder: vi.fn(),
      openExternal: vi.fn(async () => undefined),
    };
    const shellAdapter = createSafeShellAdapter(mockShell);

    const projectService = new ProjectService(projectRepo, fsAdapter, shellAdapter);
    const resourceService = new ResourceService(
      resourceRepo,
      projectRepo,
      fsAdapter,
      shellAdapter,
      'TEST-PC',
    );

    const validDir = path.join(tempRoot, 'valid-folder');
    const soonMissingDir = path.join(tempRoot, 'soon-missing-folder');
    fs.mkdirSync(validDir, { recursive: true });
    fs.mkdirSync(soonMissingDir, { recursive: true });

    const projectA = projectService.create({
      name: 'Workspace App',
      rootPath: validDir,
    });
    const projectB = projectService.create({ name: 'Other App' });

    const rValid = await resourceService.create({
      projectId: projectA.id,
      name: 'Valid Folder',
      type: 'FOLDER',
      target: validDir,
    });
    const rMissing = await resourceService.create({
      projectId: projectA.id,
      name: 'Moved Folder',
      type: 'FOLDER',
      target: soonMissingDir,
    });
    const rUrl = await resourceService.create({
      projectId: projectA.id,
      name: 'Project Repo',
      type: 'URL',
      target: 'https://github.com/example/workspace',
    });
    const rOtherProject = await resourceService.create({
      projectId: projectB.id,
      name: 'Other Repo',
      type: 'URL',
      target: 'https://github.com/example/other',
    });

    // Reject cross-project resource in batch
    await expect(
      resourceService.openBatch({
        projectId: projectA.id,
        resourceIds: [rOtherProject.id],
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    // Remove soonMissingDir to simulate broken path mid-workspace
    fs.rmSync(soonMissingDir, { recursive: true, force: true });

    const result = await resourceService.openBatch({
      projectId: projectA.id,
      resourceIds: [rMissing.id, rValid.id, rUrl.id],
      includeRootFolder: false,
      saveSelection: true,
    });

    expect(result.total).toBe(3);
    expect(result.succeeded.map((s) => s.id)).toEqual([rValid.id, rUrl.id]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]).toMatchObject({
      id: rMissing.id,
      code: 'PATH_MISSING',
    });

    // Verify in_workspace selection was persisted
    await resourceService.openBatch({
      projectId: projectA.id,
      resourceIds: [rValid.id],
      saveSelection: true,
    });
    const refreshed = resourceService.list({ projectId: projectA.id });
    expect(refreshed.find((r) => r.id === rValid.id)?.inWorkspace).toBe(true);
    expect(refreshed.find((r) => r.id === rUrl.id)?.inWorkspace).toBe(false);

    ctx.close();
  });

  it('handles Global Shortcut registration, persistence, conflict recovery, and disable cleanly', () => {
    const ctx = new DatabaseContext(dbPath, { migrationsDir });
    const settingsRepo = new SettingsRepository(ctx);
    const shellAdapter = createSafeShellAdapter({
      openPath: vi.fn(async () => ''),
      showItemInFolder: vi.fn(),
      openExternal: vi.fn(async () => undefined),
    });

    const occupiedByOs = new Set(['CommandOrControl+Shift+Space']);
    const registered = new Set<string>();
    const mockShortcutAdapter: GlobalShortcutAdapter = {
      register: vi.fn((acc: string) => {
        if (occupiedByOs.has(acc)) return false;
        registered.add(acc);
        return true;
      }),
      unregister: vi.fn((acc: string) => {
        registered.delete(acc);
      }),
      unregisterAll: vi.fn(() => {
        registered.clear();
      }),
    };

    const settingsService = new SettingsService(
      settingsRepo,
      shellAdapter,
      { dbPath, appVersion: '0.1.0' },
      mockShortcutAdapter,
    );

    const status = settingsService.initializeShortcut(() => undefined);
    expect(status).toBe('REGISTERED');
    expect(settingsService.get().globalShortcutStatus).toBe('REGISTERED');
    expect(registered.has('CommandOrControl+Alt+P')).toBe(true);

    // Attempt to register a conflicting shortcut -> throws CONFLICT & restores previous shortcut!
    expect(() =>
      settingsService.update({
        globalShortcut: 'CommandOrControl+Shift+Space',
        globalShortcutEnabled: true,
      }),
    ).toThrow(/xung đột/i);

    expect(registered.has('CommandOrControl+Alt+P')).toBe(true);
    expect(settingsService.get().globalShortcut).toBe('CommandOrControl+Alt+P');
    expect(settingsService.get().globalShortcutStatus).toBe('REGISTERED');

    // Update to a free shortcut -> succeeds and persists
    const updated = settingsService.update({
      globalShortcut: 'CommandOrControl+Alt+K',
      globalShortcutEnabled: true,
    });
    expect(updated.globalShortcut).toBe('CommandOrControl+Alt+K');
    expect(updated.globalShortcutStatus).toBe('REGISTERED');
    expect(registered.has('CommandOrControl+Alt+K')).toBe(true);

    // Disable shortcut -> unregisters and persists DISABLED
    const disabled = settingsService.update({ globalShortcutEnabled: false });
    expect(disabled.globalShortcutEnabled).toBe(false);
    expect(disabled.globalShortcutStatus).toBe('DISABLED');
    expect(registered.size).toBe(0);

    ctx.close();
  });
});
