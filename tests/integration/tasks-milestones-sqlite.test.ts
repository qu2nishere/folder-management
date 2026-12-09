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
import {
  CategoryRepository,
  MilestoneRepository,
  ProjectRepository,
  ResourceRepository,
  TaskRepository,
} from '@main/repositories';
import {
  CategoryService,
  MilestoneService,
  ProjectService,
  ResourceService,
  TaskService,
} from '@main/services';

describe('SQLite Integration — Phase 2 Tasks, Milestones, Categories & Task Context', () => {
  let tempRoot: string;
  let dbPath: string;
  let migrationsDir: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-p2-'));
    dbPath = path.join(tempRoot, 'test-p2.sqlite');
    migrationsDir = path.resolve(process.cwd(), 'src/main/database/migrations');
  });

  afterEach(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  function createHarness() {
    const db = openDatabase(dbPath, { migrationsDir });
    const projectRepo = new ProjectRepository(db);
    const resourceRepo = new ResourceRepository(db);
    const milestoneRepo = new MilestoneRepository(db);
    const categoryRepo = new CategoryRepository(db);
    const taskRepo = new TaskRepository(db);

    const fsAdapter: FilesystemAdapter = {
      checkPath: checkLocalPathAvailability,
      pickPath: vi.fn(async () => ({ canceled: true, path: null })),
    };
    const shellAdapter = createSafeShellAdapter({
      openPath: vi.fn(async () => ''),
      showItemInFolder: vi.fn(),
      openExternal: vi.fn(async () => undefined),
    });

    const projectService = new ProjectService(projectRepo, fsAdapter, shellAdapter);
    const resourceService = new ResourceService(
      resourceRepo,
      projectRepo,
      fsAdapter,
      shellAdapter,
      'TEST-PC',
    );
    const milestoneService = new MilestoneService(milestoneRepo, projectRepo);
    const categoryService = new CategoryService(categoryRepo);
    const taskService = new TaskService(
      db,
      taskRepo,
      projectRepo,
      milestoneRepo,
      categoryRepo,
      resourceRepo,
    );

    return {
      db,
      projectService,
      resourceService,
      milestoneService,
      categoryService,
      taskService,
    };
  }

  it('enforces same-project constraints for milestones and task_resources, and supports standalone tasks', async () => {
    const {
      db,
      projectService,
      resourceService,
      milestoneService,
      taskService,
    } = createHarness();

    const projectA = projectService.create({ name: 'Project A', status: 'IN_PROGRESS' });
    const projectB = projectService.create({ name: 'Project B', status: 'IN_PROGRESS' });

    const milestoneB = milestoneService.create({
      projectId: projectB.id,
      name: 'Milestone B',
    });
    const resourceA = await resourceService.create({
      projectId: projectA.id,
      name: 'Docs A',
      type: 'URL',
      target: 'https://example.com/a',
    });
    const resourceB = await resourceService.create({
      projectId: projectB.id,
      name: 'Docs B',
      type: 'URL',
      target: 'https://example.com/b',
    });

    // Reject cross-project milestone
    expect(() =>
      taskService.create({
        title: 'Task in A with milestone B',
        projectId: projectA.id,
        milestoneId: milestoneB.id,
      }),
    ).toThrow(/cùng dự án/i);

    // Reject milestone on standalone task
    expect(() =>
      taskService.create({
        title: 'Standalone with milestone',
        projectId: null,
        milestoneId: milestoneB.id,
      }),
    ).toThrow(/độc lập/i);

    // Reject resource on standalone task
    const standalone = taskService.create({
      title: 'Mua đồ dùng cá nhân',
      projectId: null,
      priority: 'LOW',
    });
    expect(standalone.projectId).toBeNull();
    expect(() =>
      taskService.attachResource({
        taskId: standalone.id,
        resourceId: resourceA.id,
      }),
    ).toThrow(/độc lập/i);

    // Create task in A with resource A, then reject attaching resource B
    const taskA = taskService.create({
      title: 'Thiết kế API',
      projectId: projectA.id,
      resourceIds: [resourceA.id],
    });
    expect(taskA.resources.map((r) => r.id)).toEqual([resourceA.id]);

    expect(() =>
      taskService.attachResource({
        taskId: taskA.id,
        resourceId: resourceB.id,
      }),
    ).toThrow(/cùng dự án/i);

    // Detach works cleanly
    const detached = taskService.detachResource({
      taskId: taskA.id,
      resourceId: resourceA.id,
    });
    expect(detached.resources).toHaveLength(0);

    db.close();
  });

  it('tracks Today/Upcoming/Overdue/Completed, completed_at, progress, SET NULL on milestone/category delete, and non-destructive project delete', async () => {
    const {
      db,
      projectService,
      resourceService,
      milestoneService,
      categoryService,
      taskService,
    } = createHarness();

    const realFolder = path.join(tempRoot, 'Real Code Folder');
    fs.mkdirSync(realFolder, { recursive: true });

    const project = projectService.create({
      name: 'Hub Core',
      status: 'IN_PROGRESS',
      rootPath: realFolder,
    });

    // Initially 0% and hasTasks=false
    expect(projectService.getById(project.id).progress).toEqual({
      doneTasks: 0,
      totalValidTasks: 0,
      percent: 0,
      hasTasks: false,
    });

    const cat = categoryService.create({ name: 'Backend', color: '#2563eb' });
    // Duplicate case-insensitive category rejected
    expect(() => categoryService.create({ name: 'backend' })).toThrow(/tồn tại/i);

    const milestone = milestoneService.create({
      projectId: project.id,
      name: 'MVP Phase 2',
      dueDate: '2026-12-20',
    });

    const folderRes = await resourceService.create({
      projectId: project.id,
      name: 'Source Code',
      type: 'FOLDER',
      target: realFolder,
    });

    const today = '2026-12-09';
    const tOverdue = taskService.create({
      title: 'Task quá hạn',
      projectId: project.id,
      milestoneId: milestone.id,
      categoryId: cat.id,
      dueDate: '2026-12-08',
      priority: 'URGENT',
      resourceIds: [folderRes.id],
    });
    const tToday = taskService.create({
      title: 'Task hôm nay',
      projectId: project.id,
      milestoneId: milestone.id,
      dueDate: '2026-12-09',
    });
    const tUpcoming = taskService.create({
      title: 'Task sắp tới',
      projectId: project.id,
      dueDate: '2026-12-15',
    });
    const tNoDue = taskService.create({
      title: 'Task không deadline',
      projectId: project.id,
    });
    taskService.create({
      title: 'Task đã hủy',
      projectId: project.id,
      milestoneId: milestone.id,
      status: 'CANCELLED',
      dueDate: '2026-12-01',
    });

    expect(taskService.list({ view: 'OVERDUE', localToday: today }).map((t) => t.id)).toEqual([
      tOverdue.id,
    ]);
    expect(taskService.list({ view: 'TODAY', localToday: today }).map((t) => t.id)).toEqual([
      tToday.id,
    ]);
    expect(
      taskService.list({ view: 'UPCOMING', localToday: today }).map((t) => t.id),
    ).toEqual([tUpcoming.id]);

    // Mark tOverdue and tToday DONE -> completed_at set, milestone becomes 100%, project becomes 50% (2/4 valid tasks)
    const done1 = taskService.update({ id: tOverdue.id, status: 'DONE' });
    expect(done1.completedAt).not.toBeNull();
    taskService.update({ id: tToday.id, status: 'DONE' });

    const msAfter = milestoneService
      .list({ projectId: project.id })
      .find((m) => m.id === milestone.id);
    expect(msAfter?.progress).toEqual({
      doneTasks: 2,
      totalValidTasks: 2,
      percent: 100,
      hasTasks: true,
    });

    const projHalf = projectService.getById(project.id);
    expect(projHalf.progress).toEqual({
      doneTasks: 2,
      totalValidTasks: 4,
      percent: 50,
      hasTasks: true,
    });

    // Complete remaining tasks -> Project reaches 100% but status MUST stay IN_PROGRESS
    taskService.update({ id: tUpcoming.id, status: 'DONE' });
    taskService.update({ id: tNoDue.id, status: 'DONE' });
    const projFull = projectService.getById(project.id);
    expect(projFull.progress?.percent).toBe(100);
    expect(projFull.status).toBe('IN_PROGRESS');

    // Reopen tOverdue -> completed_at cleared back to null
    const reopened = taskService.update({ id: tOverdue.id, status: 'TODO' });
    expect(reopened.completedAt).toBeNull();

    // Deleting milestone and category must SET NULL on tasks, NOT delete tasks
    milestoneService.delete(milestone.id);
    categoryService.delete(cat.id);
    const taskAfterUnlink = taskService.getById(tOverdue.id);
    expect(taskAfterUnlink.milestoneId).toBeNull();
    expect(taskAfterUnlink.categoryId).toBeNull();

    // Deleting project cascades DB records but NEVER deletes real disk folder (DATA-001)
    projectService.delete(project.id);
    expect(taskService.list({ projectId: project.id })).toHaveLength(0);
    expect(fs.existsSync(realFolder)).toBe(true);

    db.close();
  });
});
