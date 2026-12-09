import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  aggregateCalendarEvents,
  buildMonthGrid,
  formatLocalTimeRange,
  toLocalDateKey,
} from '@shared/domain';
import { createNoteSchema, createScheduleSchema } from '@shared/schemas';
import type { Milestone, Schedule, Task } from '@shared/types';

describe('Calendar Domain Helpers', () => {
  it('builds a Monday-first month grid with correct month flags and today marker', () => {
    // December 2026: Dec 1 is Tuesday -> offset 1 (starts on Mon Nov 30), 31 days -> 35 cells
    const grid = buildMonthGrid(2026, 11, '2026-12-09');
    expect(grid.length).toBe(35);
    expect(grid[0].dateKey).toBe('2026-11-30');
    expect(grid[0].inCurrentMonth).toBe(false);
    expect(grid[1].dateKey).toBe('2026-12-01');
    expect(grid[1].inCurrentMonth).toBe(true);
    const todayCell = grid.find((c) => c.dateKey === '2026-12-09');
    expect(todayCell?.isToday).toBe(true);
  });

  it('adds days accurately across month boundaries', () => {
    expect(addDaysIso('2026-12-25', 10)).toBe('2027-01-04');
    expect(addDaysIso('2026-12-09', -1)).toBe('2026-12-08');
  });

  it('aggregates tasks, milestones, and schedules into date buckets without duplicating tasks', () => {
    const startLocal = new Date(2026, 11, 9, 9, 30, 0);
    const endLocal = new Date(2026, 11, 9, 11, 0, 0);

    const schedules: Schedule[] = [
      {
        id: 's1',
        projectId: 'p1',
        title: 'Sprint Review',
        description: null,
        startAt: startLocal.toISOString(),
        endAt: endLocal.toISOString(),
        createdAt: startLocal.toISOString(),
        updatedAt: startLocal.toISOString(),
        deletedAt: null,
      },
    ];

    const milestones: Milestone[] = [
      {
        id: 'm1',
        projectId: 'p1',
        name: 'Beta Release',
        description: null,
        status: 'IN_PROGRESS',
        dueDate: '2026-12-09',
        createdAt: startLocal.toISOString(),
        updatedAt: startLocal.toISOString(),
        deletedAt: null,
      },
    ];

    const tasks: Task[] = [
      {
        id: 't1',
        projectId: 'p1',
        milestoneId: 'm1',
        categoryId: null,
        title: 'Finalize docs',
        description: null,
        status: 'TODO',
        priority: 'HIGH',
        dueDate: '2026-12-09',
        completedAt: null,
        createdAt: startLocal.toISOString(),
        updatedAt: startLocal.toISOString(),
        deletedAt: null,
      },
      {
        id: 't2',
        projectId: 'p1',
        milestoneId: null,
        categoryId: null,
        title: 'Cancelled task',
        description: null,
        status: 'CANCELLED',
        priority: 'LOW',
        dueDate: '2026-12-09',
        completedAt: null,
        createdAt: startLocal.toISOString(),
        updatedAt: startLocal.toISOString(),
        deletedAt: null,
      },
    ];

    expect(toLocalDateKey(startLocal.toISOString())).toBe('2026-12-09');
    expect(formatLocalTimeRange(startLocal.toISOString(), endLocal.toISOString())).toBe(
      '09:30–11:00',
    );

    const byDate = aggregateCalendarEvents({ tasks, milestones, schedules });
    const events = byDate.get('2026-12-09') ?? [];
    expect(events.map((e) => `${e.kind}:${e.id}`)).toEqual([
      'SCHEDULE:s1',
      'MILESTONE:m1',
      'TASK:t1',
    ]);
  });
});

describe('Note & Schedule Zod Schemas', () => {
  const validProjectId = '11111111-1111-4111-8111-111111111111';

  it('validates note schema', () => {
    expect(
      createNoteSchema.safeParse({
        projectId: validProjectId,
        title: '  Ghi chú kiến trúc  ',
        content: 'Nội dung chi tiết',
      }).success,
    ).toBe(true);

    expect(
      createNoteSchema.safeParse({
        projectId: validProjectId,
        title: '   ',
      }).success,
    ).toBe(false);
  });

  it('rejects schedules where endAt is before or equal to startAt', () => {
    const start = '2026-12-09T09:00:00.000Z';
    const earlier = '2026-12-09T08:00:00.000Z';
    const later = '2026-12-09T10:30:00.000Z';

    expect(
      createScheduleSchema.safeParse({
        title: 'Invalid equal',
        startAt: start,
        endAt: start,
      }).success,
    ).toBe(false);

    expect(
      createScheduleSchema.safeParse({
        title: 'Invalid earlier',
        startAt: start,
        endAt: earlier,
      }).success,
    ).toBe(false);

    expect(
      createScheduleSchema.safeParse({
        title: 'Valid session',
        startAt: start,
        endAt: later,
      }).success,
    ).toBe(true);
  });
});
