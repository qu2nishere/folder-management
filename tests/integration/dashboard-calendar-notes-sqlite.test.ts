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
  NoteRepository,
  ProjectRepository,
  ResourceRepository,
  ScheduleRepository,
  TaskRepository,
} from '@main/repositories';
import {
  DashboardService,
  MilestoneService,
  NoteService,
  ProjectService,
  ResourceService,
  ScheduleService,
  TaskService,
} from '@main/services';

describe('SQLite Integration — Phase 3 Dashboard, Calendar, Schedules & Notes', () => {
  let tempRoot: string;
  let dbPath: string;
  let migrationsDir: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'project-hub-p3-'));
    dbPath = path.join(tempRoot, 'test-p3.sqlite');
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
    const noteRepo = new NoteRepository(db);
    const scheduleRepo = new ScheduleRepository(db);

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
    const taskService = new TaskService(
      db,
      taskRepo,
      projectRepo,
      milestoneRepo,
      categoryRepo,
      resourceRepo,
    );
    const noteService = new NoteService(noteRepo, projectRepo);
    const scheduleService = new ScheduleService(scheduleRepo, projectRepo);
    const dashboardService = new DashboardService(
      projectRepo,
      taskRepo,
      milestoneRepo,
      resourceRepo,
      scheduleRepo,
    );

    return {
      db,
      projectService,
      resourceService,
      milestoneService,
      taskService,
      noteService,
      scheduleService,
      dashboardService,
    };
  }

  it('supports Notes & Schedules CRUD, enforces end_at > start_at, and cascades on project delete', () => {
    const { db, projectService, noteService, scheduleService } = createHarness();

    const project = projectService.create({ name: 'Alpha App', status: 'IN_PROGRESS' });

    const note = noteService.create({
      projectId: project.id,
      title: 'Architecture Note',
      content: 'Use offline SQLite with UUID keys.',
    });
    expect(noteService.list({ projectId: project.id, search: 'UUID' })).toHaveLength(1);

    const updatedNote = noteService.update({
      id: note.id,
      content: 'Updated architecture note.',
    });
    expect(updatedNote.content).toBe('Updated architecture note.');

    const start = new Date(2026, 11, 9, 10, 0, 0).toISOString();
    const end = new Date(2026, 11, 9, 11, 30, 0).toISOString();

    const projSchedule = scheduleService.create({
      projectId: project.id,
      title: 'Alpha Design Sync',
      startAt: start,
      endAt: end,
    });
    const personalSchedule = scheduleService.create({
      projectId: null,
      title: 'Personal Dentist',
      startAt: start,
      endAt: end,
    });

    expect(() =>
      scheduleService.update({
        id: projSchedule.id,
        endAt: new Date(2026, 11, 9, 9, 0, 0).toISOString(),
      }),
    ).toThrow(/sau thời gian bắt đầu/i);

    expect(scheduleService.list()).toHaveLength(2);

    // Deleting project cascades notes & project-linked schedules, keeping personal schedule intact
    projectService.delete(project.id);
    expect(noteService.list({ projectId: project.id })).toHaveLength(0);
    expect(scheduleService.list().map((s) => s.id)).toEqual([personalSchedule.id]);

    db.close();
  });

  it('computes consistent Dashboard summary across projects, tasks, milestones, schedules, and pinned resources', async () => {
    const {
      db,
      projectService,
      resourceService,
      milestoneService,
      taskService,
      scheduleService,
      dashboardService,
    } = createHarness();

    const today = '2026-12-09';
    const activeProj = projectService.create({
      name: 'Active App',
      status: 'IN_PROGRESS',
      isPinned: true,
    });
    projectService.create({ name: 'Planned App', status: 'PLANNED' });

    const pinnedRes = await resourceService.create({
      projectId: activeProj.id,
      name: 'Pinned GitHub',
      type: 'URL',
      target: 'https://github.com/example/active',
      isPinned: true,
    });
    await resourceService.create({
      projectId: activeProj.id,
      name: 'Regular Docs',
      type: 'URL',
      target: 'https://docs.example.com',
      isPinned: false,
    });

    const ms = milestoneService.create({
      projectId: activeProj.id,
      name: 'v1.0 Launch',
      dueDate: '2026-12-15',
    });

    const tToday = taskService.create({
      title: 'Finish dashboard',
      projectId: activeProj.id,
      dueDate: today,
    });
    taskService.create({
      title: 'Overdue fix',
      projectId: activeProj.id,
      dueDate: '2026-12-07',
    });
    taskService.create({
      title: 'Upcoming test',
      projectId: activeProj.id,
      dueDate: '2026-12-12',
    });
    taskService.create({
      title: 'Already done',
      projectId: activeProj.id,
      status: 'DONE',
      dueDate: '2026-12-06',
    });

    scheduleService.create({
      projectId: activeProj.id,
      title: 'Demo Session',
      startAt: new Date(2026, 11, 10, 14, 0, 0).toISOString(),
      endAt: new Date(2026, 11, 10, 15, 0, 0).toISOString(),
    });

    const summary = dashboardService.getSummary({
      localToday: today,
      upcomingDays: 14,
    });

    expect(summary.counts).toEqual({
      activeProjects: 1,
      todayTasks: 1,
      overdueTasks: 1,
      completedTasks: 1,
    });
    expect(summary.quickAccessResources[0].id).toBe(pinnedRes.id);
    expect(summary.upcomingSchedules).toHaveLength(1);
    expect(summary.upcomingDeadlines.some((d) => d.kind === 'MILESTONE' && d.id === ms.id)).toBe(
      true,
    );

    // Completing today task immediately updates Dashboard counts consistently
    taskService.update({ id: tToday.id, status: 'DONE' });
    const updatedSummary = dashboardService.getSummary({
      localToday: today,
      upcomingDays: 14,
    });
    expect(updatedSummary.counts.todayTasks).toBe(0);
    expect(updatedSummary.counts.completedTasks).toBe(2);

    db.close();
  });
});
