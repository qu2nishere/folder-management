import type { TaskStatus, TaskView } from '../types/domain';

export function getLocalTodayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isTaskOpen(status: TaskStatus): boolean {
  return status !== 'DONE' && status !== 'CANCELLED';
}

export function isTaskToday(
  task: { dueDate: string | null; status: TaskStatus },
  localTodayIso: string,
): boolean {
  return isTaskOpen(task.status) && task.dueDate === localTodayIso;
}

export function isTaskOverdue(
  task: { dueDate: string | null; status: TaskStatus },
  localTodayIso: string,
): boolean {
  return (
    isTaskOpen(task.status) &&
    task.dueDate !== null &&
    task.dueDate < localTodayIso
  );
}

export function isTaskUpcoming(
  task: { dueDate: string | null; status: TaskStatus },
  localTodayIso: string,
): boolean {
  return (
    isTaskOpen(task.status) &&
    task.dueDate !== null &&
    task.dueDate > localTodayIso
  );
}

export function matchesTaskView(
  task: { dueDate: string | null; status: TaskStatus },
  view: TaskView,
  localTodayIso: string,
): boolean {
  switch (view) {
    case 'ALL':
      return true;
    case 'TODAY':
      return isTaskToday(task, localTodayIso);
    case 'OVERDUE':
      return isTaskOverdue(task, localTodayIso);
    case 'UPCOMING':
      return isTaskUpcoming(task, localTodayIso);
    case 'COMPLETED':
      return task.status === 'DONE';
  }
}

export function resolveCompletedAt(
  previousStatus: TaskStatus | null,
  nextStatus: TaskStatus,
  previousCompletedAt: string | null,
  nowIso: string,
): string | null {
  if (nextStatus === 'DONE') {
    if (previousStatus === 'DONE' && previousCompletedAt) {
      return previousCompletedAt;
    }
    return nowIso;
  }
  return null;
}
