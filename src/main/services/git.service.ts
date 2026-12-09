import type { GitAdapter } from '@main/adapters/git';
import type { ProjectRepository, ResourceRepository } from '@main/repositories';
import { AppError } from '@main/security';
import type { ResourceService } from '@main/services/resource.service';
import { gitStatusInputSchema, type GitStatusInput } from '@shared/schemas';
import type { GitRepoStatus } from '@shared/types';

export class GitService {
  constructor(
    private readonly projectRepo: ProjectRepository,
    private readonly resourceRepo: ResourceRepository,
    private readonly resourceService: ResourceService,
    private readonly gitAdapter: GitAdapter,
  ) {}

  async getStatus(rawInput: GitStatusInput): Promise<GitRepoStatus> {
    const input = gitStatusInputSchema.parse(rawInput);

    if (input.resourceId) {
      const resource = this.resourceRepo.findById(input.resourceId);
      if (!resource) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên');
      }
      if (resource.type === 'URL') {
        throw new AppError(
          'VALIDATION_ERROR',
          'Không thể kiểm tra trạng thái Git cho tài nguyên dạng URL',
        );
      }

      const resolvedPath = this.resourceService.resolveResourcePath(resource);
      if (!resolvedPath) {
        return {
          status: 'PATH_MISSING',
          branch: null,
          isDirty: false,
          changedFilesCount: 0,
          untrackedFilesCount: 0,
          ahead: 0,
          behind: 0,
          checkedAt: new Date().toISOString(),
          message: 'Không thể giải quyết đường dẫn tài nguyên',
        };
      }

      return this.gitAdapter.inspectRepository(resolvedPath);
    }

    const project = this.projectRepo.findById(input.projectId!);
    if (!project) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án');
    }

    if (!project.rootPath) {
      return {
        status: 'PATH_MISSING',
        branch: null,
        isDirty: false,
        changedFilesCount: 0,
        untrackedFilesCount: 0,
        ahead: 0,
        behind: 0,
        checkedAt: new Date().toISOString(),
        message: 'Dự án chưa gắn Root Folder',
      };
    }

    return this.gitAdapter.inspectRepository(project.rootPath);
  }
}
