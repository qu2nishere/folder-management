import type {
  CheckResourceInput,
  CreateProjectInput,
  CreateResourceInput,
  PickResourceInput,
  ProjectListFilterInput,
  ResourceListFilterInput,
  UpdateProjectInput,
  UpdateResourceInput,
} from '../schemas';
import type { Project, Resource, ResourceAvailability } from '../types';

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'FORBIDDEN_SENDER'
  | 'UNSAFE_TARGET'
  | 'PATH_MISSING'
  | 'PATH_INACCESSIBLE'
  | 'OPEN_FAILED'
  | 'CONFLICT'
  | 'INTERNAL_ERROR';

export interface ApiError {
  code: ApiErrorCode;
  message: string;
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiError };

export const IPC_CHANNELS = {
  PROJECTS_LIST: 'projects:list',
  PROJECTS_GET: 'projects:get',
  PROJECTS_CREATE: 'projects:create',
  PROJECTS_UPDATE: 'projects:update',
  PROJECTS_ARCHIVE: 'projects:archive',
  PROJECTS_DELETE: 'projects:delete',
  PROJECTS_OPEN_ROOT_FOLDER: 'projects:openRootFolder',
  RESOURCES_LIST: 'resources:list',
  RESOURCES_CREATE: 'resources:create',
  RESOURCES_UPDATE: 'resources:update',
  RESOURCES_DELETE: 'resources:delete',
  RESOURCES_PICK: 'resources:pick',
  RESOURCES_OPEN: 'resources:open',
  RESOURCES_REVEAL: 'resources:reveal',
  RESOURCES_CHECK: 'resources:check',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];

export interface PickPathResult {
  canceled: boolean;
  path: string | null;
}

export interface ResourceCheckResult {
  resource: Resource;
  previousAvailability: ResourceAvailability;
  changed: boolean;
}

export interface ResourceOpenResult {
  resource: Resource;
  openedTarget: string;
}

export interface ProjectHubApi {
  projects: {
    list(filter?: ProjectListFilterInput): Promise<ApiResult<Project[]>>;
    get(id: string): Promise<ApiResult<Project>>;
    create(input: CreateProjectInput): Promise<ApiResult<Project>>;
    update(input: UpdateProjectInput): Promise<ApiResult<Project>>;
    archive(id: string): Promise<ApiResult<Project>>;
    delete(id: string): Promise<ApiResult<{ id: string }>>;
    openRootFolder(id: string): Promise<ApiResult<{ path: string }>>;
  };
  resources: {
    list(filter: ResourceListFilterInput): Promise<ApiResult<Resource[]>>;
    create(input: CreateResourceInput): Promise<ApiResult<Resource>>;
    update(input: UpdateResourceInput): Promise<ApiResult<Resource>>;
    delete(id: string): Promise<ApiResult<{ id: string }>>;
    pick(input: PickResourceInput): Promise<ApiResult<PickPathResult>>;
    open(id: string): Promise<ApiResult<ResourceOpenResult>>;
    reveal(id: string): Promise<ApiResult<ResourceOpenResult>>;
    check(input: CheckResourceInput): Promise<ApiResult<ResourceCheckResult[]>>;
  };
}
