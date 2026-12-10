import { randomUUID } from 'node:crypto';
import path from 'node:path';
import {
  expectedKindForResourceType,
  resolveStoredResourceTarget,
  type FilesystemAdapter,
} from '@main/adapters/filesystem';
import {
  buildSafeLaunchArgs,
  type AppLauncherAdapter,
} from '@main/adapters/launcher';
import type {
  ExternalAppRepository,
  ProjectRepository,
  ResourceRepository,
} from '@main/repositories';
import { AppError } from '@main/security';
import {
  createExternalAppSchema,
  externalAppIdSchema,
  openWithAppSchema,
  type CreateExternalAppInput,
  type OpenWithAppInput,
} from '@shared/schemas';
import type {
  ExternalApp,
  OpenWithAppResult,
  PickExecutableResult,
} from '@shared/types';

function normalizeExeKey(exePath: string): string {
  return path.resolve(exePath.trim()).toLowerCase();
}

export class ExternalAppService {
  constructor(
    private readonly externalAppRepo: ExternalAppRepository,
    private readonly projectRepo: ProjectRepository,
    private readonly resourceRepo: ResourceRepository,
    private readonly fsAdapter: FilesystemAdapter,
    private readonly launcherAdapter: AppLauncherAdapter,
  ) {}

  async list(): Promise<ExternalApp[]> {
    const detected = this.launcherAdapter.listDetectedApps();
    const customRows = this.externalAppRepo.list();

    const customWithStatus: ExternalApp[] = await Promise.all(
      customRows.map(async (app) => {
        const status = await this.fsAdapter.checkPath(app.executablePath, 'file');
        return {
          ...app,
          available: status === 'AVAILABLE',
        };
      }),
    );

    // Deduplicate: custom apps take precedence if user saved the same .exe path
    const customPaths = new Set(
      customWithStatus.map((item) => normalizeExeKey(item.executablePath)),
    );
    const filteredDetected = detected.filter(
      (item) => !customPaths.has(normalizeExeKey(item.executablePath)),
    );

    const merged = [...customWithStatus, ...filteredDetected];
    if (!this.launcherAdapter.getAppIcon) {
      return merged;
    }

    const getAppIcon = this.launcherAdapter.getAppIcon.bind(this.launcherAdapter);
    return Promise.all(
      merged.map(async (item) => ({
        ...item,
        iconDataUrl: item.available ? await getAppIcon(item.executablePath) : null,
      })),
    );
  }

  async pickExecutable(): Promise<PickExecutableResult> {
    return this.launcherAdapter.pickExecutable();
  }

  async create(rawInput: CreateExternalAppInput): Promise<ExternalApp> {
    const input = createExternalAppSchema.parse(rawInput);

    const existing = this.externalAppRepo.findByExecutablePathCaseInsensitive(
      input.executablePath,
    );
    if (existing) {
      throw new AppError(
        'CONFLICT',
        `Ứng dụng với đường dẫn "${input.executablePath}" đã có trong danh sách`,
      );
    }

    const availability = await this.fsAdapter.checkPath(input.executablePath, 'file');
    if (availability !== 'AVAILABLE') {
      throw new AppError(
        'PATH_MISSING',
        'Không tìm thấy file ứng dụng (.exe) tại đường dẫn đã chọn',
      );
    }

    const now = new Date().toISOString();
    return this.externalAppRepo.create({
      id: randomUUID(),
      name: input.name,
      executablePath: input.executablePath,
      supportsFolder: input.supportsFolder,
      supportsFile: input.supportsFile,
      createdAt: now,
      updatedAt: now,
    });
  }

  delete(id: string): { id: string } {
    const parsed = externalAppIdSchema.parse({ id });
    const deleted = this.externalAppRepo.hardDelete(parsed.id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy ứng dụng tùy chọn để xóa');
    }
    return { id: parsed.id };
  }

  async open(rawInput: OpenWithAppInput): Promise<OpenWithAppResult> {
    const input = openWithAppSchema.parse(rawInput);
    const app = await this.resolveApp(input.appId);
    if (!app) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy ứng dụng đã chọn');
    }
    if (!app.available) {
      throw new AppError(
        'PATH_MISSING',
        `Không tìm thấy file thực thi của "${app.name}" trên máy tính`,
      );
    }

    let targetPath: string;
    let targetKind: 'folder' | 'file';
    let targetLabel: string;

    if (input.projectId) {
      const project = this.projectRepo.findById(input.projectId);
      if (!project) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy dự án');
      }
      if (!project.rootPath) {
        throw new AppError(
          'PATH_MISSING',
          'Dự án chưa được gắn thư mục gốc (Root Folder)',
        );
      }

      const availability = await this.fsAdapter.checkPath(project.rootPath, 'folder');
      if (availability === 'MISSING') {
        throw new AppError(
          'PATH_MISSING',
          'Thư mục gốc dự án không còn tồn tại trên ổ đĩa',
        );
      }
      if (availability === 'INACCESSIBLE') {
        throw new AppError(
          'PATH_INACCESSIBLE',
          'Không có quyền truy cập thư mục gốc dự án',
        );
      }

      targetPath = project.rootPath;
      targetKind = 'folder';
      targetLabel = project.name;
    } else {
      const resource = this.resourceRepo.findById(input.resourceId!);
      if (!resource) {
        throw new AppError('NOT_FOUND', 'Không tìm thấy tài nguyên');
      }
      if (resource.type === 'URL') {
        throw new AppError(
          'VALIDATION_ERROR',
          'Không hỗ trợ mở liên kết URL bằng ứng dụng cục bộ. Hãy dùng nút Mở mặc định.',
        );
      }

      const project = this.projectRepo.findById(resource.projectId);
      const resolved = resolveStoredResourceTarget(
        resource.target,
        Boolean(resource.isRelative),
        project?.rootPath ?? null,
      );
      if (!resolved) {
        throw new AppError(
          'PATH_MISSING',
          'Không thể xác định đường dẫn tài nguyên (thiếu thư mục gốc dự án)',
        );
      }

      const expectedKind = expectedKindForResourceType(resource.type);
      const availability = await this.fsAdapter.checkPath(resolved, expectedKind);
      if (availability === 'MISSING') {
        throw new AppError(
          'PATH_MISSING',
          'Tài nguyên không còn tồn tại tại đường dẫn đã lưu',
        );
      }
      if (availability === 'INACCESSIBLE') {
        throw new AppError(
          'PATH_INACCESSIBLE',
          'Không có quyền truy cập tài nguyên này',
        );
      }

      targetPath = resolved;
      targetKind = expectedKind === 'folder' ? 'folder' : 'file';
      targetLabel = resource.name;
    }

    if (targetKind === 'folder' && !app.supportsFolder) {
      throw new AppError(
        'VALIDATION_ERROR',
        `"${app.name}" chỉ hỗ trợ mở tệp tin, không hỗ trợ mở thư mục`,
      );
    }

    const args = buildSafeLaunchArgs(app.executablePath, targetPath, targetKind);
    await this.launcherAdapter.launch(app.executablePath, args);

    return {
      appId: app.id,
      appName: app.name,
      targetPath,
      targetLabel,
    };
  }

  private async resolveApp(appId: string): Promise<ExternalApp | null> {
    const custom = this.externalAppRepo.findById(appId);
    if (custom) {
      const status = await this.fsAdapter.checkPath(custom.executablePath, 'file');
      return {
        ...custom,
        available: status === 'AVAILABLE',
      };
    }

    const detected = this.launcherAdapter
      .listDetectedApps()
      .find((item) => item.id === appId);
    return detected ?? null;
  }
}
