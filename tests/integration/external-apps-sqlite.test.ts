import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkLocalPathAvailability,
  type FilesystemAdapter,
} from '@main/adapters/filesystem';
import type { AppLauncherAdapter } from '@main/adapters/launcher';
import { createSafeShellAdapter } from '@main/adapters/shell';
import { openDatabase } from '@main/database';
import {
  ExternalAppRepository,
  ProjectRepository,
  ResourceRepository,
} from '@main/repositories';
import {
  ExternalAppService,
  ProjectService,
  ResourceService,
} from '@main/services';

describe('SQLite Integration — External Apps (Open with App)', () => {
  let tempRoot: string;
  let dbPath: string;
  let migrationsDir: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-extapp-'));
    dbPath = path.join(tempRoot, 'test-extapp.sqlite');
    migrationsDir = path.resolve(process.cwd(), 'src/main/database/migrations');
  });

  afterEach(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  function createHarness(detectedApps: ReturnType<AppLauncherAdapter['listDetectedApps']> = []) {
    const db = openDatabase(dbPath, { migrationsDir });
    const projectRepo = new ProjectRepository(db);
    const resourceRepo = new ResourceRepository(db);
    const externalAppRepo = new ExternalAppRepository(db);

    const fsAdapter: FilesystemAdapter = {
      checkPath: checkLocalPathAvailability,
      pickPath: vi.fn(async () => ({ canceled: true, path: null })),
    };

    const shellAdapter = createSafeShellAdapter({
      openPath: vi.fn(async () => ''),
      showItemInFolder: vi.fn(),
      openExternal: vi.fn(async () => undefined),
    });

    const launchSpy = vi.fn(async () => undefined);
    const launcherAdapter: AppLauncherAdapter = {
      listDetectedApps: () => detectedApps,
      pickExecutable: vi.fn(async () => ({
        canceled: true,
        path: null,
        suggestedName: null,
      })),
      launch: launchSpy,
    };

    const projectService = new ProjectService(projectRepo, fsAdapter, shellAdapter);
    const resourceService = new ResourceService(
      resourceRepo,
      projectRepo,
      fsAdapter,
      shellAdapter,
    );
    const externalAppService = new ExternalAppService(
      externalAppRepo,
      projectRepo,
      resourceRepo,
      fsAdapter,
      launcherAdapter,
    );

    return {
      db,
      projectService,
      resourceService,
      externalAppService,
      launchSpy,
    };
  }

  it('registers custom .exe app, opens project root folder & local relative resource, and rejects URL/missing paths', async () => {
    const fakeExePath = path.join(tempRoot, 'MyEditor.exe');
    const projectDir = path.join(tempRoot, 'demo-project');
    const nestedFile = path.join(projectDir, 'docs', 'spec.md');
    fs.mkdirSync(path.dirname(nestedFile), { recursive: true });
    fs.writeFileSync(fakeExePath, 'fake-exe', 'utf-8');
    fs.writeFileSync(nestedFile, '# Spec', 'utf-8');

    const { db, projectService, resourceService, externalAppService, launchSpy } =
      createHarness([
        {
          id: 'detected:notepad',
          name: 'Notepad',
          executablePath: fakeExePath,
          source: 'DETECTED',
          category: 'EDITOR',
          supportsFolder: false,
          supportsFile: true,
          available: true,
        },
      ]);

    try {
      const project = projectService.create({
        name: 'Finance App',
        rootPath: projectDir,
      });

      const fileRes = await resourceService.create({
        projectId: project.id,
        name: 'Spec Doc',
        type: 'FILE',
        target: nestedFile,
        isRelative: true,
      });

      const urlRes = await resourceService.create({
        projectId: project.id,
        name: 'Docs URL',
        type: 'URL',
        target: 'https://example.com',
      });

      // Detected Notepad cannot open folders
      await expect(
        externalAppService.open({
          appId: 'detected:notepad',
          projectId: project.id,
        }),
      ).rejects.toThrow(/chỉ hỗ trợ mở tệp tin/i);

      // Register custom .exe app (deduplicates same path against detected list)
      const customApp = await externalAppService.create({
        name: 'My Custom IDE',
        executablePath: fakeExePath,
      });

      const listed = await externalAppService.list();
      expect(listed).toHaveLength(1);
      expect(listed[0].id).toBe(customApp.id);
      expect(listed[0].source).toBe('CUSTOM');
      expect(listed[0].available).toBe(true);

      // Open project root folder with custom IDE
      const openProjectResult = await externalAppService.open({
        appId: customApp.id,
        projectId: project.id,
      });
      expect(openProjectResult.appName).toBe('My Custom IDE');
      expect(openProjectResult.targetPath).toBe(projectDir);
      expect(launchSpy).toHaveBeenCalledWith(fakeExePath, [projectDir]);

      // Open relative FILE resource with custom IDE
      const openFileResult = await externalAppService.open({
        appId: customApp.id,
        resourceId: fileRes.id,
      });
      expect(openFileResult.targetPath).toBe(nestedFile);
      expect(launchSpy).toHaveBeenCalledWith(fakeExePath, [nestedFile]);

      // Reject URL resource
      await expect(
        externalAppService.open({
          appId: customApp.id,
          resourceId: urlRes.id,
        }),
      ).rejects.toThrow(/URL/i);

      // Delete custom app does NOT delete .exe on disk (DATA-001)
      externalAppService.delete(customApp.id);
      expect(fs.existsSync(fakeExePath)).toBe(true);
    } finally {
      db.close();
    }
  });
});
