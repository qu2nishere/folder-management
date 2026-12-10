import { contextBridge } from 'electron';
import type { ProjectHubApi } from '@shared/contracts';
import { appEventsApi } from './api/app';
import { backupApi } from './api/backup';
import { categoriesApi } from './api/categories';
import { dailyPlanApi } from './api/dailyPlan';
import { dashboardApi } from './api/dashboard';
import { externalAppsApi } from './api/externalApps';
import { gitApi } from './api/git';
import { milestonesApi } from './api/milestones';
import { notesApi } from './api/notes';
import { projectsApi } from './api/projects';
import { resourcesApi } from './api/resources';
import { schedulesApi } from './api/schedules';
import { settingsApi } from './api/settings';
import { tasksApi } from './api/tasks';

const api: ProjectHubApi = {
  projects: projectsApi,
  resources: resourcesApi,
  tasks: tasksApi,
  milestones: milestonesApi,
  categories: categoriesApi,
  notes: notesApi,
  schedules: schedulesApi,
  dashboard: dashboardApi,
  settings: settingsApi,
  backup: backupApi,
  git: gitApi,
  dailyPlan: dailyPlanApi,
  externalApps: externalAppsApi,
  app: appEventsApi,
};

contextBridge.exposeInMainWorld('api', api);
