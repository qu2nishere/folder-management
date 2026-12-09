import { randomUUID } from 'node:crypto';
import os from 'node:os';
import {
  expectedKindForResourceType,
  type FilesystemAdapter,
} from '@main/adapters/filesystem';
import type { ShellAdapter } from '@main/adapters/shell';
import type { ProjectRepository, ResourceRepository } from '@main/repositories';
import { AppError, toApiError } from '@main/security';
import { isAllowedHttpUrl, isBlockedExecutablePath } from '@shared/constants';
import type {
  PickPathResult,
  ResourceCheckResult,
  ResourceOpenResult,
} from '@shared/contracts';
import {
  checkResourceSchema,
  createResourceSchema,
  openBatchResourcesSchema,
  pickResourceSchema,
  resourceIdSchema,
  resourceListFilterSchema,
  updateResourceSchema,
  type CheckResourceInput,
  type CreateResourceInput,
  type OpenBatchResourcesInput,
  type PickResourceInput,
  type ResourceListFilterInput,
  type UpdateResourceInput,
} from '@shared/schemas';
import type {
  Resource,
  ResourceAvailability,
  WorkspaceBatchOpenResult,
} from '@shared/types';

export class ResourceService {
  private readonly deviceId: string;

  constructor(
    private readonly resourceRepo: ResourceRepository,
    private readonly projectRepo: ProjectRepository,
    private readonly fsAdapter: FilesystemAdapter,
    private readonly shellAdapter: ShellAdapter,
    deviceId?: string,
  ) {
    this.deviceId = deviceId ?? os.hostname();
  }

  list(rawFilter: ResourceListFilterInput): Resource[] {
    const filter = resourceListFilterSchema.parse(rawFilter);
    return this.resourceRepo.list(filter);
  }

  async create(rawInput: CreateResourceInput): Promise<Resource> {
    const input = createResourceSchema.parse(rawInput);
    const project = this.projectRepo.findById(input.projectId);
    if (!project) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án để gắn tài nguyên');
    }

    const now = new Date().toISOString();
    let availability: ResourceAvailability = 'UNKNOWN';
    let lastCheckedAt: string | null = null;
    let deviceId: string | null = null;

    if (input.type === 'URL') {
      availability = 'AVAILABLE';
      lastCheckedAt = now;
    } else {
      availability = await this.fsAdapter.checkPath(
        input.target,
        expectedKindForResourceType(input.type),
      );
      lastCheckedAt = now;
      deviceId = this.deviceId;
    }

    return this.resourceRepo.create({
      id: randomUUID(),
      projectId: input.projectId,
      name: input.name,
      type: input.type,
      target: input.target,
      description: input.description ?? null,
      isPinned: input.isPinned,
      availability,
      lastCheckedAt,
      deviceId,
      inWorkspace: input.inWorkspace,
      createdAt: now,
      updatedAt: now,
    });
  }

  async update(rawInput: UpdateResourceInput): Promise<Resource> {
    const input = updateResourceSchema.parse(rawInput);
    const existing = this.resourceRepo.findById(input.id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên để cập nhật');
    }

    const effectiveType = input.type ?? existing.type;
    const effectiveTarget = input.target ?? existing.target;

    if (effectiveType === 'URL' && !isAllowedHttpUrl(effectiveTarget)) {
      throw new AppError(
        'VALIDATION_ERROR',
        'URL chỉ hỗ trợ giao thức http:// hoặc https:// hợp lệ',
      );
    }

    if (
      (effectiveType === 'FILE' || effectiveType === 'WORKSPACE') &&
      isBlockedExecutablePath(effectiveTarget)
    ) {
      throw new AppError(
        'UNSAFE_TARGET',
        'Không cho phép liên kết hoặc mở trực tiếp file thực thi / script nguy hiểm',
      );
    }

    const now = new Date().toISOString();
    let availability: ResourceAvailability | undefined;
    let lastCheckedAt: string | null | undefined;

    if (input.target !== undefined || input.type !== undefined) {
      if (effectiveType === 'URL') {
        availability = 'AVAILABLE';
      } else {
        availability = await this.fsAdapter.checkPath(
          effectiveTarget,
          expectedKindForResourceType(effectiveType),
        );
      }
      lastCheckedAt = now;
    }

    const updated = this.resourceRepo.update(input.id, {
      name: input.name,
      type: input.type,
      target: input.target,
      description: input.description,
      isPinned: input.isPinned,
      inWorkspace: input.inWorkspace,
      availability,
      lastCheckedAt,
      updatedAt: now,
    });

    if (!updated) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên để cập nhật');
    }
    return updated;
  }

  /**
   * Unlinks a resource record from the DB.
   * Strictly NEVER deletes the original file or folder on disk (DATA-001).
   */
  delete(id: string): { id: string } {
    const parsed = resourceIdSchema.parse({ id });
    const deleted = this.resourceRepo.hardDelete(parsed.id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên để bỏ liên kết');
    }
    return { id: parsed.id };
  }

  async pick(rawInput: PickResourceInput): Promise<PickPathResult> {
    const input = pickResourceSchema.parse(rawInput);
    return this.fsAdapter.pickPath(input);
  }

  async check(rawInput: CheckResourceInput): Promise<ResourceCheckResult[]> {
    const input = checkResourceSchema.parse(rawInput);
    const targets: Resource[] = [];

    if (input.id) {
      const one = this.resourceRepo.findById(input.id);
      if (!one) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên để kiểm tra');
      }
      targets.push(one);
    } else if (input.projectId) {
      targets.push(...this.resourceRepo.list({ projectId: input.projectId }));
    }

    const results: ResourceCheckResult[] = [];
    for (const resource of targets) {
      const checked = await this.checkSingleResource(resource);
      results.push(checked);
    }
    return results;
  }

  async open(id: string): Promise<ResourceOpenResult> {
    const parsed = resourceIdSchema.parse({ id });
    const resource = this.resourceRepo.findById(parsed.id);
    if (!resource) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên');
    }

    if (resource.type === 'URL') {
      await this.shellAdapter.openExternalUrl(resource.target);
      return { resource, openedTarget: resource.target };
    }

    const checked = await this.checkSingleResource(resource);
    if (checked.resource.availability === 'MISSING') {
      throw new AppError(
        'PATH_MISSING',
        'Đường dẫn không còn tồn tại. Hãy dùng chức năng Relink để chọn lại vị trí mới.',
      );
    }
    if (checked.resource.availability === 'INACCESSIBLE') {
      throw new AppError(
        'PATH_INACCESSIBLE',
        'Không thể truy cập đường dẫn này (thiếu quyền hoặc ổ đĩa không khả dụng).',
      );
    }

    await this.shellAdapter.openLocalPath(checked.resource.target, resource.type);
    return { resource: checked.resource, openedTarget: checked.resource.target };
  }

  async openBatch(rawInput: OpenBatchResourcesInput): Promise<WorkspaceBatchOpenResult> {
    const input = openBatchResourcesSchema.parse(rawInput);
    const project = this.projectRepo.findById(input.projectId);
    if (!project) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án để mở Workspace');
    }

    const uniqueIds = Array.from(new Set(input.resourceIds));
    const resourcesToOpen: Resource[] = [];

    for (const id of uniqueIds) {
      const res = this.resourceRepo.findById(id);
      if (!res) {
        throw new AppError('NOT_FOUND', 'Có tài nguyên không tồn tại trong danh sách đã chọn');
      }
      if (res.projectId !== project.id) {
        throw new AppError(
          'VALIDATION_ERROR',
          'Mọi tài nguyên mở trong Workspace phải thuộc cùng một dự án',
        );
      }
      resourcesToOpen.push(res);
    }

    if (input.saveSelection) {
      this.resourceRepo.setWorkspaceSelection(
        project.id,
        uniqueIds,
        new Date().toISOString(),
      );
    }

    const succeeded: WorkspaceBatchOpenResult['succeeded'] = [];
    const failed: WorkspaceBatchOpenResult['failed'] = [];

    if (input.includeRootFolder && project.rootPath) {
      try {
        const availability = await this.fsAdapter.checkPath(project.rootPath, 'folder');
        if (availability === 'MISSING') {
          throw new AppError(
            'PATH_MISSING',
            'Thư mục gốc không còn tồn tại trên ổ đĩa',
          );
        }
        if (availability === 'INACCESSIBLE') {
          throw new AppError(
            'PATH_INACCESSIBLE',
            'Không thể truy cập thư mục gốc của dự án',
          );
        }
        await this.shellAdapter.openLocalPath(project.rootPath, 'FOLDER');
        succeeded.push({
          id: `root:${project.id}`,
          name: 'Thư mục gốc (Root Folder)',
          target: project.rootPath,
        });
      } catch (err) {
        const apiErr = toApiError(err);
        failed.push({
          id: `root:${project.id}`,
          name: 'Thư mục gốc (Root Folder)',
          code: apiErr.code,
          message: apiErr.message,
        });
      }
    }

    // Open each resource independently so one failure NEVER blocks the rest
    for (const resource of resourcesToOpen) {
      try {
        const opened = await this.open(resource.id);
        succeeded.push({
          id: resource.id,
          name: resource.name,
          target: opened.openedTarget,
        });
      } catch (err) {
        const apiErr = toApiError(err);
        failed.push({
          id: resource.id,
          name: resource.name,
          code: apiErr.code,
          message: apiErr.message,
        });
      }
    }

    return {
      total: succeeded.length + failed.length,
      succeeded,
      failed,
    };
  }

  async reveal(id: string): Promise<ResourceOpenResult> {
    const parsed = resourceIdSchema.parse({ id });
    const resource = this.resourceRepo.findById(parsed.id);
    if (!resource) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên');
    }

    if (resource.type === 'URL') {
      throw new AppError(
        'VALIDATION_ERROR',
        'Không thể mở trong File Explorer đối với tài nguyên dạng URL',
      );
    }

    const checked = await this.checkSingleResource(resource);
    if (checked.resource.availability === 'MISSING') {
      throw new AppError(
        'PATH_MISSING',
        'Đường dẫn không còn tồn tại. Hãy dùng chức năng Relink để chọn lại vị trí mới.',
      );
    }
    if (checked.resource.availability === 'INACCESSIBLE') {
      throw new AppError(
        'PATH_INACCESSIBLE',
        'Không thể truy cập đường dẫn này (thiếu quyền hoặc ổ đĩa không khả dụng).',
      );
    }

    await this.shellAdapter.revealInFolder(checked.resource.target);
    return { resource: checked.resource, openedTarget: checked.resource.target };
  }

  private async checkSingleResource(resource: Resource): Promise<ResourceCheckResult> {
    const previousAvailability = resource.availability;
    const now = new Date().toISOString();

    const nextAvailability: ResourceAvailability =
      resource.type === 'URL'
        ? isAllowedHttpUrl(resource.target)
          ? 'AVAILABLE'
          : 'MISSING'
        : await this.fsAdapter.checkPath(
            resource.target,
            expectedKindForResourceType(resource.type),
          );

    const updated =
      this.resourceRepo.update(resource.id, {
        availability: nextAvailability,
        lastCheckedAt: now,
        updatedAt: resource.updatedAt,
      }) ?? resource;

    return {
      resource: updated,
      previousAvailability,
      changed: previousAvailability !== nextAvailability,
    };
  }
}
