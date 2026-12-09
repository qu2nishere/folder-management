import type {
  CalendarEvent,
  Milestone,
  Schedule,
  Task,
} from '../types/domain';
import { getLocalTodayIso } from './taskRules';

export interface CalendarDayCell {
  dateKey: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export function formatIsoDateParts(year: number, monthIndex: number, day: number): string {
  const d = new Date(year, monthIndex, day);
  return getLocalTodayIso(d);
}

export function addDaysIso(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return getLocalTodayIso(dt);
}

/**
 * Builds a Monday-first calendar grid (35 or 42 cells) for a given local month.
 */
export function buildMonthGrid(
  year: number,
  monthIndex: number,
  localTodayIso: string,
): CalendarDayCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(year, monthIndex, 1 - startOffset + i);
    const dateKey = getLocalTodayIso(cellDate);
    cells.push({
      dateKey,
      dayOfMonth: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex && cellDate.getFullYear() === year,
      isToday: dateKey === localTodayIso,
    });
  }

  return cells;
}

export function toLocalDateKey(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return '';
  return getLocalTodayIso(date);
}

export function formatLocalTimeRange(startAtIso: string, endAtIso: string): string {
  const start = new Date(startAtIso);
  const end = new Date(endAtIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
  const fmt = (d: Date) =>
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${fmt(start)}–${fmt(end)}`;
}

export function aggregateCalendarEvents(sources: {
  tasks: ReadonlyArray<Task>;
  milestones: ReadonlyArray<Milestone>;
  schedules: ReadonlyArray<Schedule>;
}): Map<string, CalendarEvent[]> {
  const byDate = new Map<string, CalendarEvent[]>();

  const pushEvent = (event: CalendarEvent) => {
    if (!event.dateKey) return;
    const list = byDate.get(event.dateKey) ?? [];
    list.push(event);
    byDate.set(event.dateKey, list);
  };

  for (const schedule of sources.schedules) {
    const dateKey = toLocalDateKey(schedule.startAt);
    pushEvent({
      kind: 'SCHEDULE',
      id: schedule.id,
      dateKey,
      title: schedule.title,
      projectId: schedule.projectId,
      startAt: schedule.startAt,
      endAt: schedule.endAt,
    });
  }

  for (const milestone of sources.milestones) {
    if (!milestone.dueDate) continue;
    pushEvent({
      kind: 'MILESTONE',
      id: milestone.id,
      dateKey: milestone.dueDate,
      title: milestone.name,
      projectId: milestone.projectId,
      status: milestone.status,
    });
  }

  for (const task of sources.tasks) {
    if (!task.dueDate || task.status === 'CANCELLED') continue;
    pushEvent({
      kind: 'TASK',
      id: task.id,
      dateKey: task.dueDate,
      title: task.title,
      projectId: task.projectId,
      status: task.status,
      priority: task.priority,
    });
  }

  // Sort within each day: Schedules by startAt -> Milestones -> Tasks
  const kindOrder: Record<CalendarEvent['kind'], number> = {
    SCHEDULE: 0,
    MILESTONE: 1,
    TASK: 2,
  };
  for (const [, events] of byDate) {
    events.sort((a, b) => {
      if (a.kind !== b.kind) return kindOrder[a.kind] - kindOrder[b.kind];
      if (a.startAt && b.startAt) return a.startAt.localeCompare(b.startAt);
      return a.title.localeCompare(b.title);
    });
  }

  return byDate;
}
