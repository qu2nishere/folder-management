import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkLocalPathAvailability,
  type FilesystemAdapter,
} from '@main/adapters/filesystem';
import { createSafeShellAdapter } from '@main/adapters/shell';
import { openDatabase } from '@main/database';
import { ProjectRepository, ResourceRepository } from '@main/repositories';
import { ProjectService, ResourceService } from '@main/services';

describe('SQLite Integration — Project & Resource Vertical Slice', () => {
  let tempRoot: string;
  let dbPath: string;
  let migrationsDir: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-int-'));
    dbPath = path.join(tempRoot, 'test-hub.sqlite');
    migrationsDir = path.resolve(process.cwd(), 'src/main/database/migrations');
  });

  afterEach(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  function createHarness() {
    const db = openDatabase(dbPath, { migrationsDir });
    const projectRepo = new ProjectRepository(db);
    const resourceRepo = new ResourceRepository(db);

    const fsAdapter: FilesystemAdapter = {
      checkPath: checkLocalPathAvailability,
      pickPath: vi.fn(async () => ({ canceled: true, path: null })),
    };

    const mockShellImpl = {
      openPath: vi.fn(async () => ''),
      showItemInFolder: vi.fn(),
      openExternal: vi.fn(async () => undefined),
    };
    const shellAdapter = createSafeShellAdapter(mockShellImpl);

    const projectService = new ProjectService(projectRepo, fsAdapter, shellAdapter);
    const resourceService = new ResourceService(
      resourceRepo,
      projectRepo,
      fsAdapter,
      shellAdapter,
      'TEST-PC',
    );

    return { db, projectService, resourceService, mockShellImpl };
  }

  it('applies migrations idempotently, persists UUID projects across reopen, and enforces archive filtering', () => {
    const { db, projectService } = createHarness();
    const fkPragma = db.pragma('foreign_keys', { simple: true });
    expect(fkPragma).toBe(1);

    const p1 = projectService.create({
      name: 'Finance App',
      status: 'IN_PROGRESS',
      isPinned: true,
    });
    const p2 = projectService.create({
      name: 'Archived Legacy',
      status: 'PLANNED',
    });

    expect(p1.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );

    projectService.archive(p2.id);
    db.close();

    // Reopen database to verify persistence and idempotent migration
    const reopened = createHarness();
    const activeOnly = reopened.projectService.list();
    expect(activeOnly.map((p) => p.id)).toEqual([p1.id]);

    const withArchived = reopened.projectService.list({ includeArchived: true });
    expect(withArchived).toHaveLength(2);
    expect(withArchived.find((p) => p.id === p2.id)?.status).toBe('ARCHIVED');
    reopened.db.close();
  });

  it('handles Unicode/space paths, open/reveal, missing path detection, relink, and non-destructive cascade delete', async () => {
    const { db, projectService, resourceService, mockShellImpl } = createHarness();

    const realProjectDir = path.join(tempRoot, 'Dự án Tiếng Việt 2026');
    const realDocsDir = path.join(realProjectDir, 'Tài liệu thiết kế');
    const realFile = path.join(realDocsDir, 'Bản thiết kế.md');
    fs.mkdirSync(realDocsDir, { recursive: true });
    fs.writeFileSync(realFile, '# Design doc', 'utf-8');

    const project = projectService.create({
      name: 'Dự án Tiếng Việt',
      rootPath: realProjectDir,
      status: 'IN_PROGRESS',
    });

    // Open root folder succeeds
    const openedRoot = await projectService.openRootFolder(project.id);
    expect(openedRoot.path).toBe(realProjectDir);
    expect(mockShellImpl.openPath).toHaveBeenCalledWith(realProjectDir);

    // Create Folder, File, and URL resources
    const folderRes = await resourceService.create({
      projectId: project.id,
      name: 'Thư mục tài liệu',
      type: 'FOLDER',
      target: realDocsDir,
    });
    const fileRes = await resourceService.create({
      projectId: project.id,
      name: 'Bản thiết kế',
      type: 'FILE',
      target: realFile,
    });
    const urlRes = await resourceService.create({
      projectId: project.id,
      name: 'GitHub Repo',
      type: 'URL',
      target: 'https://github.com/example/project-hub',
    });

    expect(folderRes.availability).toBe('AVAILABLE');
    expect(folderRes.deviceId).toBe('TEST-PC');
    expect(fileRes.availability).toBe('AVAILABLE');
    expect(urlRes.availability).toBe('AVAILABLE');

    await resourceService.open(fileRes.id);
    expect(mockShellImpl.openPath).toHaveBeenCalledWith(realFile);

    await resourceService.reveal(fileRes.id);
    expect(mockShellImpl.showItemInFolder).toHaveBeenCalledWith(realFile);

    await resourceService.open(urlRes.id);
    expect(mockShellImpl.openExternal).toHaveBeenCalledWith(
      'https://github.com/example/project-hub',
    );

    // Simulate user moving/renaming the folder on disk
    const movedDocsDir = path.join(realProjectDir, 'Tài liệu đã chuyển');
    fs.renameSync(realDocsDir, movedDocsDir);

    await expect(resourceService.open(folderRes.id)).rejects.toMatchObject({
      code: 'PATH_MISSING',
    });

    const afterFailedOpen = resourceService
      .list({ projectId: project.id })
      .find((r) => r.id === folderRes.id);
    expect(afterFailedOpen?.availability).toBe('MISSING');

    // Relink to new moved path
    const relinked = await resourceService.update({
      id: folderRes.id,
      target: movedDocsDir,
    });
    expect(relinked.availability).toBe('AVAILABLE');

    await resourceService.open(folderRes.id);
    expect(mockShellImpl.openPath).toHaveBeenCalledWith(movedDocsDir);

    // Delete project -> cascades resources in DB, NEVER deletes real files on disk (DATA-001)
    projectService.delete(project.id);
    expect(resourceService.list({ projectId: project.id })).toHaveLength(0);
    expect(fs.existsSync(realProjectDir)).toBe(true);
    expect(fs.existsSync(movedDocsDir)).toBe(true);
    expect(fs.existsSync(path.join(movedDocsDir, 'Bản thiết kế.md'))).toBe(true);

    db.close();
  });
});
