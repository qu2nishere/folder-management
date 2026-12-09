import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackupDialogAdapter } from '@main/adapters/backup';
import {
  checkLocalPathAvailability,
  type FilesystemAdapter,
} from '@main/adapters/filesystem';
import { createSafeShellAdapter } from '@main/adapters/shell';
import { DatabaseContext } from '@main/database';
import {
  CategoryRepository,
  MilestoneRepository,
  NoteRepository,
  ProjectRepository,
  ResourceRepository,
  SettingsRepository,
  TaskRepository,
} from '@main/repositories';
import {
  BackupService,
  NoteService,
  ProjectService,
  ResourceService,
  SettingsService,
  TaskService,
} from '@main/services';

describe('SQLite Integration — Phase 4 Settings & Safe Backup/Restore', () => {
  let tempRoot: string;
  let dbPath: string;
  let migrationsDir: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-p4-'));
    dbPath = path.join(tempRoot, 'live.sqlite');
    migrationsDir = path.resolve(process.cwd(), 'src/main/database/migrations');
  });

  afterEach(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  function createHarness() {
    const ctx = new DatabaseContext(dbPath, { migrationsDir });
    const projectRepo = new ProjectRepository(ctx);
    const resourceRepo = new ResourceRepository(ctx);
    const milestoneRepo = new MilestoneRepository(ctx);
    const categoryRepo = new CategoryRepository(ctx);
    const taskRepo = new TaskRepository(ctx);
    const noteRepo = new NoteRepository(ctx);
    const settingsRepo = new SettingsRepository(ctx);

    const fsAdapter: FilesystemAdapter = {
      checkPath: checkLocalPathAvailability,
      pickPath: vi.fn(async () => ({ canceled: true, path: null })),
    };
    const shellAdapter = createSafeShellAdapter({
      openPath: vi.fn(async () => ''),
      showItemInFolder: vi.fn(),
      openExternal: vi.fn(async () => undefined),
    });
    const dialogAdapter: BackupDialogAdapter = {
      pickSavePath: vi.fn(async () => null),
      pickOpenPath: vi.fn(async () => null),
    };

    const projectService = new ProjectService(projectRepo, fsAdapter, shellAdapter);
    const resourceService = new ResourceService(
      resourceRepo,
      projectRepo,
      fsAdapter,
      shellAdapter,
      'TEST-PC',
    );
    const taskService = new TaskService(
      ctx,
      taskRepo,
      projectRepo,
      milestoneRepo,
      categoryRepo,
      resourceRepo,
    );
    const noteService = new NoteService(noteRepo, projectRepo);
    const settingsService = new SettingsService(settingsRepo, shellAdapter, {
      dbPath,
      appVersion: '0.1.0',
    });
    const backupService = new BackupService(ctx, settingsService, dialogAdapter);

    return {
      ctx,
      projectService,
      resourceService,
      taskService,
      noteService,
      settingsService,
      backupService,
    };
  }

  it('persists theme settings across DB reopen', () => {
    const h1 = createHarness();
    expect(h1.settingsService.get().theme).toBe('light');

    const updated = h1.settingsService.update({ theme: 'dark' });
    expect(updated.theme).toBe('dark');
    h1.ctx.close();

    const h2 = createHarness();
    expect(h2.settingsService.get().theme).toBe('dark');
    h2.ctx.close();
  });

  it('exports consistent SQLite backup and restores full data live after mutation', async () => {
    const {
      ctx,
      projectService,
      resourceService,
      taskService,
      noteService,
      settingsService,
      backupService,
    } = createHarness();

    const project = projectService.create({
      name: 'Important Project',
      status: 'IN_PROGRESS',
    });
    await resourceService.create({
      projectId: project.id,
      name: 'Docs URL',
      type: 'URL',
      target: 'https://example.com/docs',
    });
    taskService.create({
      title: 'Critical Milestone Task',
      projectId: project.id,
      status: 'TODO',
    });
    noteService.create({
      projectId: project.id,
      title: 'Spec Note',
      content: 'Important content',
    });

    const backupFile = path.join(tempRoot, 'exported-backup.sqlite');
    const exported = await backupService.exportBackup({ destinationPath: backupFile });
    expect(exported.canceled).toBe(false);
    expect(fs.existsSync(backupFile)).toBe(true);
    expect(settingsService.get().lastBackupAt).not.toBeNull();

    // Mutate live DB (delete original project & create another one)
    projectService.delete(project.id);
    projectService.create({ name: 'Temporary Post-Backup Project' });
    expect(projectService.list().map((p) => p.name)).toEqual([
      'Temporary Post-Backup Project',
    ]);

    // Live restore from backup
    const restored = await backupService.importBackup({ sourcePath: backupFile });
    expect(restored.canceled).toBe(false);
    expect(restored.preRestoreBackupPath).not.toBeNull();
    expect(fs.existsSync(restored.preRestoreBackupPath!)).toBe(true);

    // Verify original data is completely back and DB connection is healthy
    expect(ctx.db.pragma('foreign_keys', { simple: true })).toBe(1);
    const projectsAfter = projectService.list();
    expect(projectsAfter.map((p) => p.name)).toEqual(['Important Project']);
    expect(resourceService.list({ projectId: project.id })).toHaveLength(1);
    expect(taskService.list({ projectId: project.id })).toHaveLength(1);
    expect(noteService.list({ projectId: project.id })).toHaveLength(1);

    ctx.close();
  });

  it('rejects corrupt/invalid backup files and rolls back cleanly on mid-restore failure without losing current data', async () => {
    const { ctx, projectService, backupService } = createHarness();

    const original = projectService.create({ name: 'Must Never Be Lost' });

    // 1. Non-SQLite text file
    const garbageFile = path.join(tempRoot, 'not-a-db.sqlite');
    fs.writeFileSync(garbageFile, 'definitely not sqlite content', 'utf-8');
    await expect(
      backupService.importBackup({ sourcePath: garbageFile }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    // 2. Empty SQLite DB missing Project Hub schema
    const foreignDbFile = path.join(tempRoot, 'foreign.sqlite');
    const foreignDb = new Database(foreignDbFile);
    foreignDb.exec('CREATE TABLE random_table (x INTEGER);');
    foreignDb.close();
    await expect(
      backupService.importBackup({ sourcePath: foreignDbFile }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    // 3. Missing file
    await expect(
      backupService.importBackup({
        sourcePath: path.join(tempRoot, 'missing.sqlite'),
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Current data is completely untouched
    expect(projectService.list().map((p) => p.id)).toEqual([original.id]);

    // 4. Simulate mid-restore failure -> automatic rollback from pre-restore snapshot
    const validBackup = path.join(tempRoot, 'valid-for-rollback.sqlite');
    await backupService.exportBackup({ destinationPath: validBackup });
    const newer = projectService.create({ name: 'Created After Export' });

    await expect(
      backupService.importBackup(
        { sourcePath: validBackup },
        {
          afterReplaceHook: () => {
            throw new Error('Simulated disk I/O crash during restore');
          },
        },
      ),
    ).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });

    // Rollback restored BOTH original and newer project!
    const afterRollback = projectService.list().map((p) => p.id);
    expect(afterRollback).toContain(original.id);
    expect(afterRollback).toContain(newer.id);

    ctx.close();
  });
});
