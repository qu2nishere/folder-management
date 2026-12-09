import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {
  computeRelativePathIfInside,
  expectedKindForResourceType,
  resolveStoredResourceTarget,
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
  convertToRelativeSchema,
  createResourceSchema,
  openBatchResourcesSchema,
  pickResourceSchema,
  resourceIdSchema,
  resourceListFilterSchema,
  updateResourceSchema,
  type CheckResourceInput,
  type ConvertToRelativeInput,
  type CreateResourceInput,
  type OpenBatchResourcesInput,
  type PickResourceInput,
  type ResourceListFilterInput,
  type UpdateResourceInput,
} from '@shared/schemas';
import type {
  ConvertToRelativeResult,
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
    const items = this.resourceRepo.list(filter);
    const rootCache = new Map<string, string | null>();
    return items.map((r) => this.decorateWithResolvedTarget(r, rootCache));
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
    let storedTarget = input.target;
    let isRelative = false;

    if (input.type === 'URL') {
      availability = 'AVAILABLE';
      lastCheckedAt = now;
    } else {
      if (input.isRelative) {
        storedTarget = this.normalizeRelativeInput(input.target, project.rootPath);
        isRelative = true;
      }

      const resolved = resolveStoredResourceTarget(
        storedTarget,
        isRelative,
        project.rootPath,
      );
      availability = resolved
        ? await this.fsAdapter.checkPath(
            resolved,
            expectedKindForResourceType(input.type),
          )
        : 'MISSING';
      lastCheckedAt = now;
      deviceId = this.deviceId;
    }

    const created = this.resourceRepo.create({
      id: randomUUID(),
      projectId: input.projectId,
      name: input.name,
      type: input.type,
      target: storedTarget,
      description: input.description ?? null,
      isPinned: input.isPinned,
      availability,
      lastCheckedAt,
      deviceId,
      inWorkspace: input.inWorkspace,
      isRelative,
      createdAt: now,
      updatedAt: now,
    });

    return this.decorateWithResolvedTarget(created);
  }

  async update(rawInput: UpdateResourceInput): Promise<Resource> {
    const input = updateResourceSchema.parse(rawInput);
    const existing = this.resourceRepo.findById(input.id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên để cập nhật');
    }

    const project = this.projectRepo.findById(existing.projectId);
    const effectiveType = input.type ?? existing.type;
    let effectiveTarget = input.target ?? existing.target;
    let effectiveIsRelative =
      effectiveType === 'URL'
        ? false
        : input.isRelative !== undefined
          ? input.isRelative
          : Boolean(existing.isRelative);

    if (effectiveType === 'URL' && !isAllowedHttpUrl(effectiveTarget)) {
      throw new AppError(
        'VALIDATION_ERROR',
        'URL chỉ hỗ trợ giao thức http:// hoặc https:// hợp lệ',
      );
    }

    if (effectiveType !== 'URL') {
      if (effectiveIsRelative) {
        effectiveTarget = this.normalizeRelativeInput(
          effectiveTarget,
          project?.rootPath ?? null,
        );
      } else if (existing.isRelative && input.isRelative === false && !input.target) {
        // Converting from relative back to absolute path
        const resolved = resolveStoredResourceTarget(
          existing.target,
          true,
          project?.rootPath ?? null,
        );
        if (resolved) {
          effectiveTarget = resolved;
        }
      }

      const resolvedForCheck = resolveStoredResourceTarget(
        effectiveTarget,
        effectiveIsRelative,
        project?.rootPath ?? null,
      );

      if (
        (effectiveType === 'FILE' || effectiveType === 'WORKSPACE') &&
        isBlockedExecutablePath(resolvedForCheck ?? effectiveTarget)
      ) {
        throw new AppError(
          'UNSAFE_TARGET',
          'Không cho phép liên kết hoặc mở trực tiếp file thực thi / script nguy hiểm',
        );
      }
    }

    const now = new Date().toISOString();
    let availability: ResourceAvailability | undefined;
    let lastCheckedAt: string | null | undefined;

    if (
      input.target !== undefined ||
      input.type !== undefined ||
      input.isRelative !== undefined
    ) {
      if (effectiveType === 'URL') {
        availability = 'AVAILABLE';
      } else {
        const resolved = resolveStoredResourceTarget(
          effectiveTarget,
          effectiveIsRelative,
          project?.rootPath ?? null,
        );
        availability = resolved
          ? await this.fsAdapter.checkPath(
              resolved,
              expectedKindForResourceType(effectiveType),
            )
          : 'MISSING';
      }
      lastCheckedAt = now;
    }

    const updated = this.resourceRepo.update(input.id, {
      name: input.name,
      type: input.type,
      target:
        input.target !== undefined || input.isRelative !== undefined
          ? effectiveTarget
          : undefined,
      description: input.description,
      isPinned: input.isPinned,
      inWorkspace: input.inWorkspace,
      isRelative:
        input.isRelative !== undefined || effectiveType === 'URL'
          ? effectiveIsRelative
          : undefined,
      availability,
      lastCheckedAt,
      updatedAt: now,
    });

    if (!updated) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên để cập nhật');
    }
    return this.decorateWithResolvedTarget(updated);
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
      return {
        resource: this.decorateWithResolvedTarget(resource),
        openedTarget: resource.target,
      };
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

    const resolvedTarget = checked.resource.resolvedTarget ?? checked.resource.target;
    await this.shellAdapter.openLocalPath(resolvedTarget, resource.type);
    return { resource: checked.resource, openedTarget: resolvedTarget };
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
        throw new AppError(
          'NOT_FOUND',
          'Có tài nguyên không tồn tại trong danh sách đã chọn',
        );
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

    const resolvedTarget = checked.resource.resolvedTarget ?? checked.resource.target;
    await this.shellAdapter.revealInFolder(resolvedTarget);
    return { resource: checked.resource, openedTarget: resolvedTarget };
  }

  convertProjectResourcesToRelative(
    rawInput: ConvertToRelativeInput,
  ): ConvertToRelativeResult {
    const input = convertToRelativeSchema.parse(rawInput);
    const project = this.projectRepo.findById(input.projectId);
    if (!project) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án');
    }
    if (!project.rootPath) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Dự án chưa gắn Root Folder nên không thể chuyển sang đường dẫn tương đối',
      );
    }

    const list = this.resourceRepo.list({ projectId: project.id });
    const now = new Date().toISOString();
    let convertedCount = 0;
    let skippedCount = 0;

    for (const resource of list) {
      if (resource.type === 'URL' || resource.isRelative) {
        skippedCount += 1;
        continue;
      }

      const rel = computeRelativePathIfInside(resource.target, project.rootPath);
      if (!rel) {
        skippedCount += 1;
        continue;
      }

      this.resourceRepo.update(resource.id, {
        target: rel,
        isRelative: true,
        updatedAt: now,
      });
      convertedCount += 1;
    }

    return { convertedCount, skippedCount };
  }

  resolveResourcePath(resource: Resource): string | null {
    if (resource.type === 'URL') return resource.target;
    const project = this.projectRepo.findById(resource.projectId);
    return resolveStoredResourceTarget(
      resource.target,
      Boolean(resource.isRelative),
      project?.rootPath ?? null,
    );
  }

  private normalizeRelativeInput(
    rawTarget: string,
    projectRootPath: string | null,
  ): string {
    if (!projectRootPath || !projectRootPath.trim()) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Dự án cần gắn Root Folder trước khi lưu tài nguyên bằng đường dẫn tương đối',
      );
    }

    if (path.isAbsolute(rawTarget)) {
      const rel = computeRelativePathIfInside(rawTarget, projectRootPath);
      if (!rel) {
        throw new AppError(
          'VALIDATION_ERROR',
          'Đường dẫn tài nguyên phải nằm bên trong Root Folder của dự án để lưu dạng tương đối',
        );
      }
      return rel;
    }

    // Already relative -> verify it does not traverse outside rootPath
    resolveStoredResourceTarget(rawTarget, true, projectRootPath);
    return rawTarget.replace(/\\/g, '/').replace(/^\.\//, '') || '.';
  }

  private decorateWithResolvedTarget(
    resource: Resource,
    rootCache?: Map<string, string | null>,
  ): Resource {
    if (resource.type === 'URL' || !resource.isRelative) {
      return {
        ...resource,
        resolvedTarget: resource.target,
      };
    }

    let rootPath: string | null;
    if (rootCache && rootCache.has(resource.projectId)) {
      rootPath = rootCache.get(resource.projectId) ?? null;
    } else {
      rootPath = this.projectRepo.findById(resource.projectId)?.rootPath ?? null;
      rootCache?.set(resource.projectId, rootPath);
    }

    try {
      const resolved = resolveStoredResourceTarget(resource.target, true, rootPath);
      return {
        ...resource,
        resolvedTarget: resolved ?? resource.target,
      };
    } catch {
      return {
        ...resource,
        resolvedTarget: resource.target,
      };
    }
  }

  private async checkSingleResource(resource: Resource): Promise<ResourceCheckResult> {
    const previousAvailability = resource.availability;
    const now = new Date().toISOString();

    let nextAvailability: ResourceAvailability;
    if (resource.type === 'URL') {
      nextAvailability = isAllowedHttpUrl(resource.target) ? 'AVAILABLE' : 'MISSING';
    } else {
      const project = this.projectRepo.findById(resource.projectId);
      let resolved: string | null = null;
      try {
        resolved = resolveStoredResourceTarget(
          resource.target,
          Boolean(resource.isRelative),
          project?.rootPath ?? null,
        );
      } catch {
        resolved = null;
      }

      nextAvailability = resolved
        ? await this.fsAdapter.checkPath(
            resolved,
            expectedKindForResourceType(resource.type),
          )
        : 'MISSING';
    }

    const updated =
      this.resourceRepo.update(resource.id, {
        availability: nextAvailability,
        lastCheckedAt: now,
        updatedAt: resource.updatedAt,
      }) ?? resource;

    return {
      resource: this.decorateWithResolvedTarget(updated),
      previousAvailability,
      changed: previousAvailability !== nextAvailability,
    };
  }
}
