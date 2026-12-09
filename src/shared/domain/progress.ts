import type { ProgressSummary, TaskStatus } from '../types/domain';

export function calculateProgressFromCounts(
  doneTasks: number,
  totalValidTasks: number,
): ProgressSummary {
  const safeTotal = Math.max(0, totalValidTasks);
  const safeDone = Math.max(0, Math.min(doneTasks, safeTotal));

  if (safeTotal === 0) {
    return {
      doneTasks: 0,
      totalValidTasks: 0,
      percent: 0,
      hasTasks: false,
    };
  }

  return {
    doneTasks: safeDone,
    totalValidTasks: safeTotal,
    percent: Math.round((safeDone / safeTotal) * 100),
    hasTasks: true,
  };
}

export function calculateProgress(
  tasks: ReadonlyArray<{ status: TaskStatus }>,
): ProgressSummary {
  let totalValidTasks = 0;
  let doneTasks = 0;

  for (const task of tasks) {
    if (task.status === 'CANCELLED') continue;
    totalValidTasks += 1;
    if (task.status === 'DONE') {
      doneTasks += 1;
    }
  }

  return calculateProgressFromCounts(doneTasks, totalValidTasks);
}
