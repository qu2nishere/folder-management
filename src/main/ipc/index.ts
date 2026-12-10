import type { TrustedSenderConfig } from '@main/security';
import type {
  BackupService,
  CategoryService,
  DailyPlanService,
  DashboardService,
  ExternalAppService,
  GitService,
  MilestoneService,
  NoteService,
  ProjectService,
  ResourceService,
  ScheduleService,
  SettingsService,
  TaskService,
} from '@main/services';
import { registerBackupIpc } from './backup.ipc';
import { registerCategoryIpc } from './categories.ipc';
import { registerDailyPlanIpc } from './dailyPlan.ipc';
import { registerDashboardIpc } from './dashboard.ipc';
import { registerExternalAppsIpc } from './externalApps.ipc';
import { registerGitIpc } from './git.ipc';
import { registerMilestoneIpc } from './milestones.ipc';
import { registerNoteIpc } from './notes.ipc';
import { registerProjectIpc } from './projects.ipc';
import { registerResourceIpc } from './resources.ipc';
import { registerScheduleIpc } from './schedules.ipc';
import { registerSettingsIpc } from './settings.ipc';
import { registerTaskIpc } from './tasks.ipc';

export interface IpcServices {
  projectService: ProjectService;
  resourceService: ResourceService;
  taskService: TaskService;
  milestoneService: MilestoneService;
  categoryService: CategoryService;
  noteService: NoteService;
  scheduleService: ScheduleService;
  dashboardService: DashboardService;
  settingsService: SettingsService;
  backupService: BackupService;
  gitService: GitService;
  dailyPlanService: DailyPlanService;
  externalAppService: ExternalAppService;
}

export function registerAllIpcHandlers(
  services: IpcServices,
  senderConfig: TrustedSenderConfig,
): void {
  registerProjectIpc(services.projectService, senderConfig);
  registerResourceIpc(services.resourceService, services.taskService, senderConfig);
  registerTaskIpc(services.taskService, senderConfig);
  registerMilestoneIpc(services.milestoneService, senderConfig);
  registerCategoryIpc(services.categoryService, senderConfig);
  registerNoteIpc(services.noteService, senderConfig);
  registerScheduleIpc(services.scheduleService, senderConfig);
  registerDashboardIpc(services.dashboardService, senderConfig);
  registerSettingsIpc(services.settingsService, senderConfig);
  registerBackupIpc(services.backupService, senderConfig);
  registerGitIpc(services.gitService, senderConfig);
  registerDailyPlanIpc(services.dailyPlanService, senderConfig);
  registerExternalAppsIpc(services.externalAppService, senderConfig);
}
