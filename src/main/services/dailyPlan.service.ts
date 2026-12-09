import { randomUUID } from 'node:crypto';
import type { DailyPlanRepository, TaskRepository } from '@main/repositories';
import { AppError } from '@main/security';
import { getLocalTodayIso } from '@shared/domain';
import {
  dailyPlanAddTaskSchema,
  dailyPlanGetSchema,
  dailyPlanItemIdSchema,
  dailyPlanReorderSchema,
  dailyPlanUpdateItemSchema,
  type DailyPlanAddTaskInput,
  type DailyPlanGetInput,
  type DailyPlanReorderInput,
  type DailyPlanUpdateItemInput,
} from '@shared/schemas';
import type { DailyPlanItem, DailyPlanSummary, Task } from '@shared/types';

export class DailyPlanService {
  constructor(
    private readonly dailyPlanRepo: DailyPlanRepository,
    private readonly taskRepo: TaskRepository,
  ) {}

  get(rawInput?: DailyPlanGetInput): DailyPlanSummary {
    const input = dailyPlanGetSchema.parse(rawInput);
    const planDate = input.planDate ?? getLocalTodayIso();

    const items = this.dailyPlanRepo.listByDate(planDate);
    const plannedTaskIds = new Set(items.map((item) => item.taskId));

    // Aggregate overdue, due on planDate, and other open tasks as editable candidates
    const overdue = this.taskRepo.list({ view: 'OVERDUE' }, planDate);
    const dueOnDate = this.taskRepo.list({ view: 'TODAY' }, planDate);
    const allOpen = this.taskRepo
      .list({ view: 'ALL', sortBy: 'priority', sortOrder: 'desc' }, planDate)
      .filter((t) => t.status !== 'DONE' && t.status !== 'CANCELLED');

    const candidateMap = new Map<string, Task>();
    for (const task of [...overdue, ...dueOnDate, ...allOpen]) {
      if (!plannedTaskIds.has(task.id) && !candidateMap.has(task.id)) {
        candidateMap.set(task.id, task);
      }
    }

    const completedCount = items.filter((item) => item.task.status === 'DONE').length;

    return {
      planDate,
      items,
      candidates: Array.from(candidateMap.values()),
      completedCount,
      totalCount: items.length,
    };
  }

  /**
   * Adds a task to a day's priority plan.
   * Strictly NEVER mutates `task.due_date` (PDD section 16).
   */
  addTask(rawInput: DailyPlanAddTaskInput): DailyPlanItem {
    const input = dailyPlanAddTaskSchema.parse(rawInput);
    const task = this.taskRepo.findById(input.taskId);
    if (!task) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy công việc để thêm vào kế hoạch ngày');
    }
    if (task.status === 'CANCELLED') {
      throw new AppError(
        'VALIDATION_ERROR',
        'Không thể thêm công việc đã hủy vào kế hoạch ngày',
      );
    }

    const existing = this.dailyPlanRepo.findByDateAndTask(input.planDate, input.taskId);
    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    return this.dailyPlanRepo.create({
      id: randomUUID(),
      planDate: input.planDate,
      taskId: input.taskId,
      position: this.dailyPlanRepo.getNextPosition(input.planDate),
      note: input.note ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  updateItem(rawInput: DailyPlanUpdateItemInput): DailyPlanItem {
    const input = dailyPlanUpdateItemSchema.parse(rawInput);
    const updated = this.dailyPlanRepo.update(input.id, {
      note: input.note,
      position: input.position,
      updatedAt: new Date().toISOString(),
    });
    if (!updated) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy mục kế hoạch ngày để cập nhật');
    }
    return updated;
  }

  reorder(rawInput: DailyPlanReorderInput): DailyPlanSummary {
    const input = dailyPlanReorderSchema.parse(rawInput);
    this.dailyPlanRepo.reorder(
      input.planDate,
      input.orderedItemIds,
      new Date().toISOString(),
    );
    return this.get({ planDate: input.planDate });
  }

  removeItem(id: string): { id: string } {
    const parsed = dailyPlanItemIdSchema.parse({ id });
    const removed = this.dailyPlanRepo.delete(parsed.id);
    if (!removed) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy mục kế hoạch ngày để gỡ bỏ');
    }
    return { id: parsed.id };
  }
}
