import { randomUUID } from 'node:crypto';
import type { FilesystemAdapter } from '@main/adapters/filesystem';
import type { ShellAdapter } from '@main/adapters/shell';
import type { ProjectRepository } from '@main/repositories';
import { AppError } from '@main/security';
import {
  createProjectSchema,
  projectIdSchema,
  projectListFilterSchema,
  updateProjectSchema,
  type CreateProjectInput,
  type ProjectListFilterInput,
  type UpdateProjectInput,
} from '@shared/schemas';
import type { Project } from '@shared/types';

export class ProjectService {
  constructor(
    private readonly projectRepo: ProjectRepository,
    private readonly fsAdapter: FilesystemAdapter,
    private readonly shellAdapter: ShellAdapter,
  ) {}

  list(rawFilter?: ProjectListFilterInput): Project[] {
    const filter = projectListFilterSchema.parse(rawFilter);
    return this.projectRepo.list(filter);
  }

  getById(id: string): Project {
    const parsed = projectIdSchema.parse({ id });
    const project = this.projectRepo.findById(parsed.id);
    if (!project) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án');
    }
    return project;
  }

  create(rawInput: CreateProjectInput): Project {
    const input = createProjectSchema.parse(rawInput);
    const now = new Date().toISOString();

    return this.projectRepo.create({
      id: randomUUID(),
      name: input.name,
      description: input.description ?? null,
      status: input.status,
      rootPath: input.rootPath ?? null,
      color: input.color ?? '#2563eb',
      isPinned: input.isPinned,
      startDate: input.startDate ?? null,
      dueDate: input.dueDate ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(rawInput: UpdateProjectInput): Project {
    const input = updateProjectSchema.parse(rawInput);
    const existing = this.projectRepo.findById(input.id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án để cập nhật');
    }

    const effectiveStart =
      input.startDate !== undefined ? input.startDate : existing.startDate;
    const effectiveDue = input.dueDate !== undefined ? input.dueDate : existing.dueDate;
    if (effectiveStart && effectiveDue && effectiveDue < effectiveStart) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Ngày hạn hoàn thành không được trước ngày bắt đầu',
      );
    }

    const updated = this.projectRepo.update(input.id, {
      name: input.name,
      description: input.description,
      status: input.status,
      rootPath: input.rootPath,
      color: input.color,
      isPinned: input.isPinned,
      startDate: input.startDate,
      dueDate: input.dueDate,
      updatedAt: new Date().toISOString(),
    });

    if (!updated) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án để cập nhật');
    }
    return updated;
  }

  archive(id: string): Project {
    const parsed = projectIdSchema.parse({ id });
    const existing = this.projectRepo.findById(parsed.id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án để lưu trữ');
    }
    const updated = this.projectRepo.update(parsed.id, {
      status: 'ARCHIVED',
      isPinned: false,
      updatedAt: new Date().toISOString(),
    });
    if (!updated) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án để lưu trữ');
    }
    return updated;
  }

  /**
   * Deletes the project record (and cascades its DB references like resources).
   * Strictly NEVER touches any file or folder on the user's disk (DATA-001).
   */
  delete(id: string): { id: string } {
    const parsed = projectIdSchema.parse({ id });
    const deleted = this.projectRepo.hardDelete(parsed.id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án để xóa');
    }
    return { id: parsed.id };
  }

  async openRootFolder(id: string): Promise<{ path: string }> {
    const project = this.getById(id);
    if (!project.rootPath) {
      throw new AppError('PATH_MISSING', 'Dự án chưa được gắn thư mục gốc (Root Folder)');
    }

    const availability = await this.fsAdapter.checkPath(project.rootPath, 'folder');
    if (availability === 'MISSING') {
      throw new AppError(
        'PATH_MISSING',
        'Thư mục gốc không còn tồn tại. Vui lòng cập nhật lại đường dẫn Root Folder.',
      );
    }
    if (availability === 'INACCESSIBLE') {
      throw new AppError(
        'PATH_INACCESSIBLE',
        'Không có quyền truy cập hoặc ổ đĩa chứa thư mục gốc không khả dụng.',
      );
    }

    await this.shellAdapter.openLocalPath(project.rootPath, 'FOLDER');
    return { path: project.rootPath };
  }
}
