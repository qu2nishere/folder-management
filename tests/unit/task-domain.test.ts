import { describe, expect, it } from 'vitest';
import {
  calculateProgress,
  getLocalTodayIso,
  isTaskOverdue,
  isTaskToday,
  isTaskUpcoming,
  matchesTaskView,
  resolveCompletedAt,
} from '@shared/domain';
import {
  createCategorySchema,
  createMilestoneSchema,
  createTaskSchema,
} from '@shared/schemas';

describe('Task & Milestone Progress Calculation', () => {
  it('returns 0% and hasTasks=false when empty or all tasks are CANCELLED', () => {
    expect(calculateProgress([])).toEqual({
      doneTasks: 0,
      totalValidTasks: 0,
      percent: 0,
      hasTasks: false,
    });

    expect(
      calculateProgress([{ status: 'CANCELLED' }, { status: 'CANCELLED' }]),
    ).toEqual({
      doneTasks: 0,
      totalValidTasks: 0,
      percent: 0,
      hasTasks: false,
    });
  });

  it('computes DONE / (non-CANCELLED) * 100 accurately', () => {
    const result = calculateProgress([
      { status: 'DONE' },
      { status: 'TODO' },
      { status: 'IN_PROGRESS' },
      { status: 'CANCELLED' },
    ]);
    expect(result).toEqual({
      doneTasks: 1,
      totalValidTasks: 3,
      percent: 33,
      hasTasks: true,
    });

    const allDone = calculateProgress([
      { status: 'DONE' },
      { status: 'DONE' },
      { status: 'CANCELLED' },
    ]);
    expect(allDone).toEqual({
      doneTasks: 2,
      totalValidTasks: 2,
      percent: 100,
      hasTasks: true,
    });
  });
});

describe('Task Date Filters (Today / Upcoming / Overdue / Completed)', () => {
  const today = '2026-12-09';

  it('classifies open tasks by local YYYY-MM-DD due date', () => {
    const dueToday = { dueDate: '2026-12-09', status: 'TODO' as const };
    const dueYesterday = { dueDate: '2026-12-08', status: 'IN_PROGRESS' as const };
    const dueTomorrow = { dueDate: '2026-12-10', status: 'BLOCKED' as const };
    const noDueDate = { dueDate: null, status: 'TODO' as const };

    expect(isTaskToday(dueToday, today)).toBe(true);
    expect(isTaskOverdue(dueToday, today)).toBe(false);
    expect(isTaskUpcoming(dueToday, today)).toBe(false);

    expect(isTaskOverdue(dueYesterday, today)).toBe(true);
    expect(isTaskToday(dueYesterday, today)).toBe(false);

    expect(isTaskUpcoming(dueTomorrow, today)).toBe(true);
    expect(isTaskOverdue(dueTomorrow, today)).toBe(false);

    // Task without deadline is NEVER overdue
    expect(isTaskOverdue(noDueDate, today)).toBe(false);
    expect(isTaskToday(noDueDate, today)).toBe(false);
    expect(isTaskUpcoming(noDueDate, today)).toBe(false);
  });

  it('excludes DONE and CANCELLED tasks from Today, Overdue, and Upcoming', () => {
    const doneYesterday = { dueDate: '2026-12-08', status: 'DONE' as const };
    const cancelledToday = { dueDate: '2026-12-09', status: 'CANCELLED' as const };

    expect(matchesTaskView(doneYesterday, 'OVERDUE', today)).toBe(false);
    expect(matchesTaskView(doneYesterday, 'COMPLETED', today)).toBe(true);

    expect(matchesTaskView(cancelledToday, 'TODAY', today)).toBe(false);
    expect(matchesTaskView(cancelledToday, 'COMPLETED', today)).toBe(false);
  });

  it('formats local date without UTC drift', () => {
    const date = new Date(2026, 11, 9, 0, 15, 0); // Local Dec 9, 2026 00:15
    expect(getLocalTodayIso(date)).toBe('2026-12-09');
  });
});

describe('completed_at State Transitions & Schemas', () => {
  it('sets completed_at when transitioning to DONE and clears when reopened', () => {
    const t1 = '2026-12-09T06:00:00.000Z';
    const t2 = '2026-12-09T07:00:00.000Z';

    expect(resolveCompletedAt('TODO', 'DONE', null, t1)).toBe(t1);
    expect(resolveCompletedAt('DONE', 'DONE', t1, t2)).toBe(t1);
    expect(resolveCompletedAt('DONE', 'IN_PROGRESS', t1, t2)).toBeNull();
    expect(resolveCompletedAt('DONE', 'CANCELLED', t1, t2)).toBeNull();
  });

  it('validates task, milestone, and category Zod schemas', () => {
    expect(createTaskSchema.safeParse({ title: '  ' }).success).toBe(false);
    expect(
      createTaskSchema.safeParse({
        title: 'Viết test Phase 2',
        dueDate: '2026-02-30',
      }).success,
    ).toBe(false);
    expect(
      createTaskSchema.safeParse({
        title: 'Việc cá nhân độc lập',
        priority: 'HIGH',
        dueDate: '2026-12-09',
      }).success,
    ).toBe(true);

    expect(createCategorySchema.safeParse({ name: '' }).success).toBe(false);
    expect(
      createMilestoneSchema.safeParse({
        projectId: 'not-a-uuid',
        name: 'v1',
      }).success,
    ).toBe(false);
  });
});
