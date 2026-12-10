export const PROJECT_STATUSES = [
  'PLANNED',
  'IN_PROGRESS',
  'ON_HOLD',
  'COMPLETED',
  'ARCHIVED',
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const TASK_STATUSES = [
  'TODO',
  'IN_PROGRESS',
  'BLOCKED',
  'DONE',
  'CANCELLED',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const MILESTONE_STATUSES = ['PLANNED', 'IN_PROGRESS', 'COMPLETED'] as const;

export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const TASK_VIEWS = [
  'ALL',
  'TODAY',
  'UPCOMING',
  'OVERDUE',
  'COMPLETED',
] as const;

export type TaskView = (typeof TASK_VIEWS)[number];

export const RESOURCE_TYPES = [
  'FOLDER',
  'FILE',
  'WORKSPACE',
  'GIT_LOCAL',
  'URL',
] as const;

export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_AVAILABILITIES = [
  'UNKNOWN',
  'AVAILABLE',
  'MISSING',
  'INACCESSIBLE',
] as const;

export type ResourceAvailability = (typeof RESOURCE_AVAILABILITIES)[number];

export interface ProgressSummary {
  doneTasks: number;
  totalValidTasks: number;
  percent: number;
  hasTasks: boolean;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  rootPath: string | null;
  color: string | null;
  isPinned: boolean;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  resourceCount?: number;
  progress?: ProgressSummary;
}

export interface Resource {
  id: string;
  projectId: string;
  name: string;
  type: ResourceType;
  target: string;
  description: string | null;
  isPinned: boolean;
  availability: ResourceAvailability;
  lastCheckedAt: string | null;
  deviceId: string | null;
  inWorkspace?: boolean;
  isRelative?: boolean;
  resolvedTarget?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Milestone {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  status: MilestoneStatus;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  progress?: ProgressSummary;
}

export interface Category {
  id: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  taskCount?: number;
}

export interface Task {
  id: string;
  projectId: string | null;
  milestoneId: string | null;
  categoryId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  resourceCount?: number;
}

export interface TaskDetail extends Task {
  resources: Resource[];
}

export interface Note {
  id: string;
  projectId: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Schedule {
  id: string;
  projectId: string | null;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface UpcomingDeadlineItem {
  kind: 'TASK' | 'MILESTONE';
  id: string;
  title: string;
  dueDate: string;
  projectId: string | null;
  status: TaskStatus | MilestoneStatus;
  priority?: TaskPriority;
}

export interface DashboardSummary {
  counts: {
    activeProjects: number;
    todayTasks: number;
    overdueTasks: number;
    completedTasks: number;
  };
  recentProjects: Project[];
  todayTasks: Task[];
  overdueTasks: Task[];
  upcomingDeadlines: UpcomingDeadlineItem[];
  upcomingSchedules: Schedule[];
  quickAccessResources: Resource[];
}

export type CalendarEventKind = 'TASK' | 'MILESTONE' | 'SCHEDULE';

export interface CalendarEvent {
  kind: CalendarEventKind;
  id: string;
  dateKey: string;
  title: string;
  projectId: string | null;
  startAt?: string;
  endAt?: string;
  status?: TaskStatus | MilestoneStatus;
  priority?: TaskPriority;
}

export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const APP_LANGUAGES = ['vi', 'en'] as const;

export type AppLanguage = (typeof APP_LANGUAGES)[number];

export type GlobalShortcutStatus =
  | 'REGISTERED'
  | 'DISABLED'
  | 'CONFLICT'
  | 'INVALID';

export interface AppSettings {
  theme: ThemePreference;
  language: AppLanguage;
  dataDir: string;
  dbPath: string;
  appVersion: string;
  lastBackupAt: string | null;
  globalShortcut: string;
  globalShortcutEnabled: boolean;
  globalShortcutStatus: GlobalShortcutStatus;
}

export interface WorkspaceBatchItemSuccess {
  id: string;
  name: string;
  target: string;
}

export interface WorkspaceBatchItemFailure {
  id: string;
  name: string;
  code: string;
  message: string;
}

export interface WorkspaceBatchOpenResult {
  total: number;
  succeeded: WorkspaceBatchItemSuccess[];
  failed: WorkspaceBatchItemFailure[];
}

export type QuickAccessItemKind = 'PROJECT' | 'RESOURCE' | 'TASK';

export interface QuickAccessItem {
  kind: QuickAccessItemKind;
  id: string;
  title: string;
  subtitle: string;
  projectId: string | null;
  isPinned?: boolean;
  resourceType?: ResourceType;
  availability?: ResourceAvailability;
  taskStatus?: TaskStatus;
  score: number;
}

export type GitStatusState =
  | 'OK'
  | 'NOT_A_REPO'
  | 'GIT_UNAVAILABLE'
  | 'PATH_MISSING'
  | 'TIMEOUT'
  | 'ERROR';

export interface GitRepoStatus {
  status: GitStatusState;
  branch: string | null;
  isDirty: boolean;
  changedFilesCount: number;
  untrackedFilesCount: number;
  ahead: number;
  behind: number;
  checkedAt: string;
  message?: string;
}

export interface DailyPlanItem {
  id: string;
  planDate: string;
  taskId: string;
  position: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  task: Task;
}

export interface DailyPlanSummary {
  planDate: string;
  items: DailyPlanItem[];
  candidates: Task[];
  completedCount: number;
  totalCount: number;
}

export interface ConvertToRelativeResult {
  convertedCount: number;
  skippedCount: number;
}

export interface BackupExportResult {
  canceled: boolean;
  path: string | null;
  exportedAt: string | null;
}

export interface BackupImportResult {
  canceled: boolean;
  restoredFrom: string | null;
  preRestoreBackupPath: string | null;
  restoredAt: string | null;
}

export type ExternalAppSource = 'DETECTED' | 'CUSTOM';

export type ExternalAppCategory = 'IDE' | 'EDITOR' | 'TERMINAL' | 'TOOL';

export interface ExternalApp {
  id: string;
  name: string;
  executablePath: string;
  source: ExternalAppSource;
  category: ExternalAppCategory;
  supportsFolder: boolean;
  supportsFile: boolean;
  available: boolean;
  iconDataUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PickExecutableResult {
  canceled: boolean;
  path: string | null;
  suggestedName: string | null;
}

export interface OpenWithAppResult {
  appId: string;
  appName: string;
  targetPath: string;
  targetLabel: string;
}



