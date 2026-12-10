import type {
  BackupExportInput,
  BackupImportInput,
  CheckResourceInput,
  ConvertToRelativeInput,
  CreateCategoryInput,
  CreateExternalAppInput,
  CreateMilestoneInput,
  CreateNoteInput,
  CreateProjectInput,
  CreateResourceInput,
  CreateScheduleInput,
  CreateTaskInput,
  DailyPlanAddTaskInput,
  DailyPlanGetInput,
  DailyPlanReorderInput,
  DailyPlanUpdateItemInput,
  DashboardSummaryInput,
  GitStatusInput,
  MilestoneListFilterInput,
  NoteListFilterInput,
  OpenBatchResourcesInput,
  OpenWithAppInput,
  PickResourceInput,
  ProjectListFilterInput,
  ResourceListFilterInput,
  ScheduleListFilterInput,
  TaskListFilterInput,
  TaskResourceLinkInput,
  UpdateCategoryInput,
  UpdateMilestoneInput,
  UpdateNoteInput,
  UpdateProjectInput,
  UpdateResourceInput,
  UpdateScheduleInput,
  UpdateSettingsInput,
  UpdateTaskInput,
} from '../schemas';
import type {
  AppSettings,
  BackupExportResult,
  BackupImportResult,
  Category,
  ConvertToRelativeResult,
  DailyPlanItem,
  DailyPlanSummary,
  DashboardSummary,
  ExternalApp,
  GitRepoStatus,
  Milestone,
  Note,
  OpenWithAppResult,
  PickExecutableResult,
  Project,
  Resource,
  ResourceAvailability,
  Schedule,
  Task,
  TaskDetail,
  WorkspaceBatchOpenResult,
} from '../types';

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
  RESOURCES_OPEN_BATCH: 'resources:openBatch',
  RESOURCES_REVEAL: 'resources:reveal',
  RESOURCES_CHECK: 'resources:check',
  RESOURCES_ATTACH_TO_TASK: 'resources:attachToTask',
  RESOURCES_DETACH_FROM_TASK: 'resources:detachFromTask',
  RESOURCES_CONVERT_TO_RELATIVE: 'resources:convertToRelative',
  TASKS_LIST: 'tasks:list',
  TASKS_GET: 'tasks:get',
  TASKS_CREATE: 'tasks:create',
  TASKS_UPDATE: 'tasks:update',
  TASKS_DELETE: 'tasks:delete',
  MILESTONES_LIST: 'milestones:list',
  MILESTONES_CREATE: 'milestones:create',
  MILESTONES_UPDATE: 'milestones:update',
  MILESTONES_DELETE: 'milestones:delete',
  CATEGORIES_LIST: 'categories:list',
  CATEGORIES_CREATE: 'categories:create',
  CATEGORIES_UPDATE: 'categories:update',
  CATEGORIES_DELETE: 'categories:delete',
  NOTES_LIST: 'notes:list',
  NOTES_CREATE: 'notes:create',
  NOTES_UPDATE: 'notes:update',
  NOTES_DELETE: 'notes:delete',
  SCHEDULES_LIST: 'schedules:list',
  SCHEDULES_CREATE: 'schedules:create',
  SCHEDULES_UPDATE: 'schedules:update',
  SCHEDULES_DELETE: 'schedules:delete',
  DASHBOARD_GET_SUMMARY: 'dashboard:getSummary',
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
  SETTINGS_OPEN_DATA_DIR: 'settings:openDataDir',
  BACKUP_EXPORT: 'backup:export',
  BACKUP_IMPORT: 'backup:import',
  GIT_GET_STATUS: 'git:getStatus',
  DAILY_PLAN_GET: 'dailyPlan:get',
  DAILY_PLAN_ADD_TASK: 'dailyPlan:addTask',
  DAILY_PLAN_UPDATE_ITEM: 'dailyPlan:updateItem',
  DAILY_PLAN_REORDER: 'dailyPlan:reorder',
  DAILY_PLAN_REMOVE_ITEM: 'dailyPlan:removeItem',
  EXTERNAL_APPS_LIST: 'externalApps:list',
  EXTERNAL_APPS_CREATE: 'externalApps:create',
  EXTERNAL_APPS_DELETE: 'externalApps:delete',
  EXTERNAL_APPS_PICK_EXECUTABLE: 'externalApps:pickExecutable',
  EXTERNAL_APPS_OPEN: 'externalApps:open',
  APP_QUICK_ACCESS_TRIGGERED: 'app:quickAccessTriggered',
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
    openBatch(input: OpenBatchResourcesInput): Promise<ApiResult<WorkspaceBatchOpenResult>>;
    reveal(id: string): Promise<ApiResult<ResourceOpenResult>>;
    check(input: CheckResourceInput): Promise<ApiResult<ResourceCheckResult[]>>;
    attachToTask(input: TaskResourceLinkInput): Promise<ApiResult<TaskDetail>>;
    detachFromTask(input: TaskResourceLinkInput): Promise<ApiResult<TaskDetail>>;
    convertToRelative(
      input: ConvertToRelativeInput,
    ): Promise<ApiResult<ConvertToRelativeResult>>;
  };
  tasks: {
    list(filter?: TaskListFilterInput): Promise<ApiResult<Task[]>>;
    get(id: string): Promise<ApiResult<TaskDetail>>;
    create(input: CreateTaskInput): Promise<ApiResult<TaskDetail>>;
    update(input: UpdateTaskInput): Promise<ApiResult<TaskDetail>>;
    delete(id: string): Promise<ApiResult<{ id: string }>>;
  };
  milestones: {
    list(filter?: MilestoneListFilterInput): Promise<ApiResult<Milestone[]>>;
    create(input: CreateMilestoneInput): Promise<ApiResult<Milestone>>;
    update(input: UpdateMilestoneInput): Promise<ApiResult<Milestone>>;
    delete(id: string): Promise<ApiResult<{ id: string }>>;
  };
  categories: {
    list(): Promise<ApiResult<Category[]>>;
    create(input: CreateCategoryInput): Promise<ApiResult<Category>>;
    update(input: UpdateCategoryInput): Promise<ApiResult<Category>>;
    delete(id: string): Promise<ApiResult<{ id: string }>>;
  };
  notes: {
    list(filter: NoteListFilterInput): Promise<ApiResult<Note[]>>;
    create(input: CreateNoteInput): Promise<ApiResult<Note>>;
    update(input: UpdateNoteInput): Promise<ApiResult<Note>>;
    delete(id: string): Promise<ApiResult<{ id: string }>>;
  };
  schedules: {
    list(filter?: ScheduleListFilterInput): Promise<ApiResult<Schedule[]>>;
    create(input: CreateScheduleInput): Promise<ApiResult<Schedule>>;
    update(input: UpdateScheduleInput): Promise<ApiResult<Schedule>>;
    delete(id: string): Promise<ApiResult<{ id: string }>>;
  };
  dashboard: {
    getSummary(input?: DashboardSummaryInput): Promise<ApiResult<DashboardSummary>>;
  };
  settings: {
    get(): Promise<ApiResult<AppSettings>>;
    update(input: UpdateSettingsInput): Promise<ApiResult<AppSettings>>;
    openDataDir(): Promise<ApiResult<{ path: string }>>;
  };
  backup: {
    export(input?: BackupExportInput): Promise<ApiResult<BackupExportResult>>;
    import(input?: BackupImportInput): Promise<ApiResult<BackupImportResult>>;
  };
  git: {
    getStatus(input: GitStatusInput): Promise<ApiResult<GitRepoStatus>>;
  };
  dailyPlan: {
    get(input?: DailyPlanGetInput): Promise<ApiResult<DailyPlanSummary>>;
    addTask(input: DailyPlanAddTaskInput): Promise<ApiResult<DailyPlanItem>>;
    updateItem(input: DailyPlanUpdateItemInput): Promise<ApiResult<DailyPlanItem>>;
    reorder(input: DailyPlanReorderInput): Promise<ApiResult<DailyPlanSummary>>;
    removeItem(id: string): Promise<ApiResult<{ id: string }>>;
  };
  externalApps: {
    list(): Promise<ApiResult<ExternalApp[]>>;
    create(input: CreateExternalAppInput): Promise<ApiResult<ExternalApp>>;
    delete(id: string): Promise<ApiResult<{ id: string }>>;
    pickExecutable(): Promise<ApiResult<PickExecutableResult>>;
    open(input: OpenWithAppInput): Promise<ApiResult<OpenWithAppResult>>;
  };
  app: {
    onQuickAccessOpen(callback: () => void): () => void;
  };
}
