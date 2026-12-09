import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkLocalPathAvailability,
  type FilesystemAdapter,
} from '@main/adapters/filesystem';
import { createSystemGitAdapter } from '@main/adapters/git';
import { createSafeShellAdapter } from '@main/adapters/shell';
import { DatabaseContext } from '@main/database';
import {
  CategoryRepository,
  DailyPlanRepository,
  MilestoneRepository,
  ProjectRepository,
  ResourceRepository,
  TaskRepository,
} from '@main/repositories';
import {
  DailyPlanService,
  GitService,
  ProjectService,
  ResourceService,
  TaskService,
} from '@main/services';

describe('SQLite Integration — Phase 6 Git Read-Only, Daily Planning & Relative Path', () => {
  let tempRoot: string;
  let dbPath: string;
  let migrationsDir: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-p6-'));
    dbPath = path.join(tempRoot, 'test-p6.sqlite');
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
    const dailyPlanRepo = new DailyPlanRepository(ctx);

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
    const gitAdapter = createSystemGitAdapter({ timeoutMs: 4000 });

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
    const gitService = new GitService(
      projectRepo,
      resourceRepo,
      resourceService,
      gitAdapter,
    );
    const dailyPlanService = new DailyPlanService(dailyPlanRepo, taskRepo);

    return {
      ctx,
      projectService,
      resourceService,
      taskService,
      gitService,
      dailyPlanService,
      mockShell,
    };
  }

  it('inspects real Git repository read-only (clean -> dirty) and handles non-repo folders safely', async () => {
    const { ctx, projectService, resourceService, gitService } = createHarness();

    const gitDir = path.join(tempRoot, 'demo-git-repo');
    const plainDir = path.join(tempRoot, 'plain-folder');
    fs.mkdirSync(gitDir, { recursive: true });
    fs.mkdirSync(plainDir, { recursive: true });

    execFileSync('git', ['init'], { cwd: gitDir, windowsHide: true });

    const gitProject = projectService.create({
      name: 'Git Repo Project',
      rootPath: gitDir,
    });
    const plainProject = projectService.create({
      name: 'Plain Project',
      rootPath: plainDir,
    });

    const cleanStatus = await gitService.getStatus({ projectId: gitProject.id });
    expect(cleanStatus.status).toBe('OK');
    expect(cleanStatus.branch).toBeTruthy();
    expect(cleanStatus.isDirty).toBe(false);

    // Create untracked file -> dirty detected read-only
    fs.writeFileSync(path.join(gitDir, 'README.md'), '# hello', 'utf-8');
    const dirtyStatus = await gitService.getStatus({ projectId: gitProject.id });
    expect(dirtyStatus.status).toBe('OK');
    expect(dirtyStatus.isDirty).toBe(true);
    expect(dirtyStatus.untrackedFilesCount).toBe(1);

    // Works via GIT_LOCAL resource too (even with relative path '.')
    const gitRes = await resourceService.create({
      projectId: gitProject.id,
      name: 'Main Repo',
      type: 'GIT_LOCAL',
      target: gitDir,
      isRelative: true,
    });
    expect(gitRes.target).toBe('.');
    const resGitStatus = await gitService.getStatus({ resourceId: gitRes.id });
    expect(resGitStatus.status).toBe('OK');
    expect(resGitStatus.isDirty).toBe(true);

    // Non-git folder returns NOT_A_REPO
    const plainStatus = await gitService.getStatus({ projectId: plainProject.id });
    expect(plainStatus.status).toBe('NOT_A_REPO');

    ctx.close();
  });

  it('resolves relative resources automatically after moving entire project root folder and converts existing resources', async () => {
    const { ctx, projectService, resourceService, mockShell } = createHarness();

    const dirA = path.join(tempRoot, 'ProjectLocationA');
    const docsA = path.join(dirA, 'docs');
    const designFileA = path.join(docsA, 'DESIGN.md');
    fs.mkdirSync(docsA, { recursive: true });
    fs.writeFileSync(designFileA, '# Spec', 'utf-8');

    const project = projectService.create({
      name: 'Movable Project',
      rootPath: dirA,
    });

    // Create 1 relative resource directly and 1 absolute resource to convert later
    const relFolder = await resourceService.create({
      projectId: project.id,
      name: 'Docs Folder',
      type: 'FOLDER',
      target: docsA,
      isRelative: true,
    });
    expect(relFolder.isRelative).toBe(true);
    expect(relFolder.target).toBe('docs');

    const absFile = await resourceService.create({
      projectId: project.id,
      name: 'Design File',
      type: 'FILE',
      target: designFileA,
      isRelative: false,
    });
    expect(absFile.isRelative).toBe(false);

    const converted = resourceService.convertProjectResourcesToRelative({
      projectId: project.id,
    });
    expect(converted.convertedCount).toBe(1);

    // Move the ENTIRE project directory from dirA -> dirB on disk
    const dirB = path.join(tempRoot, 'ProjectLocationB');
    fs.renameSync(dirA, dirB);

    // Update ONLY project.rootPath -> all relative resources resolve to dirB automatically!
    projectService.update({ id: project.id, rootPath: dirB });

    const checked = await resourceService.check({ projectId: project.id });
    expect(checked).toHaveLength(2);
    for (const item of checked) {
      expect(item.resource.availability).toBe('AVAILABLE');
      expect(item.resource.resolvedTarget?.startsWith(dirB)).toBe(true);
    }

    await resourceService.open(absFile.id);
    expect(mockShell.openPath).toHaveBeenCalledWith(path.join(dirB, 'docs', 'DESIGN.md'));

    ctx.close();
  });

  it('manages editable Daily Plan priority list without mutating original task deadlines', () => {
    const { ctx, projectService, taskService, dailyPlanService } = createHarness();

    const project = projectService.create({ name: 'Daily App' });
    const planDate = '2026-12-09';

    const tOverdue = taskService.create({
      title: 'Fix overdue bug',
      projectId: project.id,
      dueDate: '2026-12-07',
      priority: 'URGENT',
    });
    const tToday = taskService.create({
      title: 'Write docs',
      projectId: project.id,
      dueDate: planDate,
      priority: 'HIGH',
    });

    const initial = dailyPlanService.get({ planDate });
    expect(initial.items).toHaveLength(0);
    expect(initial.candidates.map((t) => t.id)).toEqual([tOverdue.id, tToday.id]);

    const item1 = dailyPlanService.addTask({
      planDate,
      taskId: tOverdue.id,
      note: 'Do first thing in morning',
    });
    const item2 = dailyPlanService.addTask({
      planDate,
      taskId: tToday.id,
    });

    // Reorder: put item2 ahead of item1
    const reordered = dailyPlanService.reorder({
      planDate,
      orderedItemIds: [item2.id, item1.id],
    });
    expect(reordered.items.map((i) => i.taskId)).toEqual([tToday.id, tOverdue.id]);

    // Update note and mark task DONE
    dailyPlanService.updateItem({ id: item2.id, note: 'Focus 1h' });
    taskService.update({ id: tToday.id, status: 'DONE' });

    const updatedPlan = dailyPlanService.get({ planDate });
    expect(updatedPlan.completedCount).toBe(1);
    expect(updatedPlan.totalCount).toBe(2);
    expect(updatedPlan.items[0].note).toBe('Focus 1h');

    // Original due dates MUST remain untouched!
    expect(taskService.getById(tOverdue.id).dueDate).toBe('2026-12-07');
    expect(taskService.getById(tToday.id).dueDate).toBe(planDate);

    // Removing from plan does NOT delete the underlying task
    dailyPlanService.removeItem(item1.id);
    expect(taskService.getById(tOverdue.id).title).toBe('Fix overdue bug');

    ctx.close();
  });
});
