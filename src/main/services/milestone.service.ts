import { randomUUID } from 'node:crypto';
import type { MilestoneRepository, ProjectRepository } from '@main/repositories';
import { AppError } from '@main/security';
import {
  createMilestoneSchema,
  milestoneIdSchema,
  milestoneListFilterSchema,
  updateMilestoneSchema,
  type CreateMilestoneInput,
  type MilestoneListFilterInput,
  type UpdateMilestoneInput,
} from '@shared/schemas';
import type { Milestone } from '@shared/types';

export class MilestoneService {
  constructor(
    private readonly milestoneRepo: MilestoneRepository,
    private readonly projectRepo: ProjectRepository,
  ) {}

  list(rawFilter?: MilestoneListFilterInput): Milestone[] {
    const filter = milestoneListFilterSchema.parse(rawFilter);
    if (filter.projectId) {
      return this.milestoneRepo.listByProject(filter.projectId);
    }
    return this.milestoneRepo.listAll();
  }

  create(rawInput: CreateMilestoneInput): Milestone {
    const input = createMilestoneSchema.parse(rawInput);
    const project = this.projectRepo.findById(input.projectId);
    if (!project) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án để tạo milestone');
    }

    const now = new Date().toISOString();
    return this.milestoneRepo.create({
      id: randomUUID(),
      projectId: input.projectId,
      name: input.name,
      description: input.description ?? null,
      status: input.status,
      dueDate: input.dueDate ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(rawInput: UpdateMilestoneInput): Milestone {
    const input = updateMilestoneSchema.parse(rawInput);
    const existing = this.milestoneRepo.findById(input.id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy milestone để cập nhật');
    }

    const updated = this.milestoneRepo.update(input.id, {
      name: input.name,
      description: input.description,
      status: input.status,
      dueDate: input.dueDate,
      updatedAt: new Date().toISOString(),
    });
    if (!updated) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy milestone để cập nhật');
    }
    return updated;
  }

  delete(id: string): { id: string } {
    const parsed = milestoneIdSchema.parse({ id });
    const deleted = this.milestoneRepo.hardDelete(parsed.id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy milestone để xóa');
    }
    return { id: parsed.id };
  }
}
