import { randomUUID } from 'node:crypto';
import type { ProjectRepository, ScheduleRepository } from '@main/repositories';
import { AppError } from '@main/security';
import {
  createScheduleSchema,
  scheduleIdSchema,
  scheduleListFilterSchema,
  updateScheduleSchema,
  type CreateScheduleInput,
  type ScheduleListFilterInput,
  type UpdateScheduleInput,
} from '@shared/schemas';
import type { Schedule } from '@shared/types';

export class ScheduleService {
  constructor(
    private readonly scheduleRepo: ScheduleRepository,
    private readonly projectRepo: ProjectRepository,
  ) {}

  list(rawFilter?: ScheduleListFilterInput): Schedule[] {
    const filter = scheduleListFilterSchema.parse(rawFilter);
    return this.scheduleRepo.list(filter);
  }

  create(rawInput: CreateScheduleInput): Schedule {
    const input = createScheduleSchema.parse(rawInput);
    const projectId = input.projectId ?? null;

    if (projectId) {
      const project = this.projectRepo.findById(projectId);
      if (!project) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy dự án được chọn');
      }
    }

    const now = new Date().toISOString();
    return this.scheduleRepo.create({
      id: randomUUID(),
      projectId,
      title: input.title,
      description: input.description ?? null,
      startAt: input.startAt,
      endAt: input.endAt,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(rawInput: UpdateScheduleInput): Schedule {
    const input = updateScheduleSchema.parse(rawInput);
    const existing = this.scheduleRepo.findById(input.id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy sự kiện lịch để cập nhật');
    }

    if (input.projectId) {
      const project = this.projectRepo.findById(input.projectId);
      if (!project) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy dự án được chọn');
      }
    }

    const effectiveStart = input.startAt ?? existing.startAt;
    const effectiveEnd = input.endAt ?? existing.endAt;
    if (Date.parse(effectiveEnd) <= Date.parse(effectiveStart)) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Thời gian kết thúc phải sau thời gian bắt đầu',
      );
    }

    const updated = this.scheduleRepo.update(input.id, {
      projectId: input.projectId,
      title: input.title,
      description: input.description,
      startAt: input.startAt,
      endAt: input.endAt,
      updatedAt: new Date().toISOString(),
    });
    if (!updated) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy sự kiện lịch để cập nhật');
    }
    return updated;
  }

  delete(id: string): { id: string } {
    const parsed = scheduleIdSchema.parse({ id });
    const deleted = this.scheduleRepo.hardDelete(parsed.id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy sự kiện lịch để xóa');
    }
    return { id: parsed.id };
  }
}
