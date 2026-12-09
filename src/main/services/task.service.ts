import { randomUUID } from 'node:crypto';
import { resolveDb, type DatabaseSource } from '@main/database';
import type {
  CategoryRepository,
  MilestoneRepository,
  ProjectRepository,
  ResourceRepository,
  TaskRepository,
} from '@main/repositories';
import { AppError } from '@main/security';
import { getLocalTodayIso, resolveCompletedAt } from '@shared/domain';
import {
  createTaskSchema,
  taskIdSchema,
  taskListFilterSchema,
  taskResourceLinkSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type TaskListFilterInput,
  type TaskResourceLinkInput,
  type UpdateTaskInput,
} from '@shared/schemas';
import type { Task, TaskDetail } from '@shared/types';

export class TaskService {
  constructor(
    private readonly dbSource: DatabaseSource,
    private readonly taskRepo: TaskRepository,
    private readonly projectRepo: ProjectRepository,
    private readonly milestoneRepo: MilestoneRepository,
    private readonly categoryRepo: CategoryRepository,
    private readonly resourceRepo: ResourceRepository,
  ) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  list(rawFilter?: TaskListFilterInput): Task[] {
    const filter = taskListFilterSchema.parse(rawFilter);
    const localTodayIso = filter.localToday ?? getLocalTodayIso();
    return this.taskRepo.list(filter, localTodayIso);
  }

  getById(id: string): TaskDetail {
    const parsed = taskIdSchema.parse({ id });
    const task = this.taskRepo.findById(parsed.id);
    if (!task) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy công việc');
    }
    return {
      ...task,
      resources: this.taskRepo.listResourcesForTask(task.id),
    };
  }

  create(rawInput: CreateTaskInput): TaskDetail {
    const input = createTaskSchema.parse(rawInput);

    const runTx = this.db.transaction(() => {
      const projectId = input.projectId ?? null;
      const milestoneId = input.milestoneId ?? null;
      const categoryId = input.categoryId ?? null;
      const resourceIds = input.resourceIds ?? [];

      this.validateTaskRelations({
        projectId,
        milestoneId,
        categoryId,
        resourceIds,
      });

      const now = new Date().toISOString();
      const id = randomUUID();
      const completedAt = resolveCompletedAt(null, input.status, null, now);

      this.taskRepo.create({
        id,
        projectId,
        milestoneId,
        categoryId,
        title: input.title,
        description: input.description ?? null,
        status: input.status,
        priority: input.priority,
        dueDate: input.dueDate ?? null,
        completedAt,
        createdAt: now,
        updatedAt: now,
      });

      for (const resourceId of resourceIds) {
        this.taskRepo.attachResource(id, resourceId, now);
      }

      return this.getById(id);
    });

    return runTx();
  }

  update(rawInput: UpdateTaskInput): TaskDetail {
    const input = updateTaskSchema.parse(rawInput);

    const runTx = this.db.transaction(() => {
      const existing = this.taskRepo.findById(input.id);
      if (!existing) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy công việc để cập nhật');
      }

      const projectChanged =
        input.projectId !== undefined && input.projectId !== existing.projectId;
      const effectiveProjectId =
        input.projectId !== undefined ? input.projectId : existing.projectId;

      let effectiveMilestoneId =
        input.milestoneId !== undefined ? input.milestoneId : existing.milestoneId;
      if (projectChanged && input.milestoneId === undefined) {
        effectiveMilestoneId = null;
      }

      const effectiveCategoryId =
        input.categoryId !== undefined ? input.categoryId : existing.categoryId;

      this.validateTaskRelations({
        projectId: effectiveProjectId,
        milestoneId: effectiveMilestoneId,
        categoryId: effectiveCategoryId,
      });

      if (projectChanged) {
        // Keep Task Context strictly scoped to the task's current project
        this.taskRepo.detachAllResources(existing.id);
      }

      const now = new Date().toISOString();
      const nextStatus = input.status ?? existing.status;
      const completedAt =
        input.status !== undefined
          ? resolveCompletedAt(existing.status, nextStatus, existing.completedAt, now)
          : undefined;

      const updated = this.taskRepo.update(existing.id, {
        projectId: input.projectId,
        milestoneId:
          input.milestoneId !== undefined
            ? input.milestoneId
            : projectChanged
              ? null
              : undefined,
        categoryId: input.categoryId,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        dueDate: input.dueDate,
        completedAt,
        updatedAt: now,
      });

      if (!updated) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy công việc để cập nhật');
      }

      return this.getById(existing.id);
    });

    return runTx();
  }

  delete(id: string): { id: string } {
    const parsed = taskIdSchema.parse({ id });
    const deleted = this.taskRepo.hardDelete(parsed.id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy công việc để xóa');
    }
    return { id: parsed.id };
  }

  attachResource(rawInput: TaskResourceLinkInput): TaskDetail {
    const input = taskResourceLinkSchema.parse(rawInput);

    const runTx = this.db.transaction(() => {
      const task = this.taskRepo.findById(input.taskId);
      if (!task) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy công việc');
      }
      if (!task.projectId) {
        throw new AppError(
          'VALIDATION_ERROR',
          'Công việc độc lập chưa hỗ trợ gắn tài nguyên ở phiên bản MVP',
        );
      }

      const resource = this.resourceRepo.findById(input.resourceId);
      if (!resource) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên');
      }
      if (resource.projectId !== task.projectId) {
        throw new AppError(
          'VALIDATION_ERROR',
          'Tài nguyên liên kết phải thuộc cùng dự án với công việc',
        );
      }

      this.taskRepo.attachResource(task.id, resource.id, new Date().toISOString());
      return this.getById(task.id);
    });

    return runTx();
  }

  detachResource(rawInput: TaskResourceLinkInput): TaskDetail {
    const input = taskResourceLinkSchema.parse(rawInput);
    const task = this.taskRepo.findById(input.taskId);
    if (!task) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy công việc');
    }
    this.taskRepo.detachResource(task.id, input.resourceId);
    return this.getById(task.id);
  }

  private validateTaskRelations(params: {
    projectId: string | null;
    milestoneId: string | null;
    categoryId: string | null;
    resourceIds?: string[];
  }): void {
    const { projectId, milestoneId, categoryId, resourceIds = [] } = params;

    if (projectId) {
      const project = this.projectRepo.findById(projectId);
      if (!project) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy dự án được chọn');
      }
    }

    if (categoryId) {
      const category = this.categoryRepo.findById(categoryId);
      if (!category) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục được chọn');
      }
    }

    if (milestoneId) {
      if (!projectId) {
        throw new AppError(
          'VALIDATION_ERROR',
          'Công việc độc lập không thể gắn milestone',
        );
      }
      const milestone = this.milestoneRepo.findById(milestoneId);
      if (!milestone) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy milestone được chọn');
      }
      if (milestone.projectId !== projectId) {
        throw new AppError(
          'VALIDATION_ERROR',
          'Milestone phải thuộc cùng dự án với công việc',
        );
      }
    }

    if (resourceIds.length > 0) {
      if (!projectId) {
        throw new AppError(
          'VALIDATION_ERROR',
          'Công việc độc lập chưa hỗ trợ gắn tài nguyên ở phiên bản MVP',
        );
      }
      for (const resourceId of resourceIds) {
        const resource = this.resourceRepo.findById(resourceId);
        if (!resource) {
          throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên được chọn');
        }
        if (resource.projectId !== projectId) {
          throw new AppError(
            'VALIDATION_ERROR',
            'Tài nguyên liên kết phải thuộc cùng dự án với công việc',
          );
        }
      }
    }
  }
}
