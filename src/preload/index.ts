import { contextBridge } from 'electron';
import type { ProjectHubApi } from '@shared/contracts';
import { categoriesApi } from './api/categories';
import { dashboardApi } from './api/dashboard';
import { milestonesApi } from './api/milestones';
import { notesApi } from './api/notes';
import { projectsApi } from './api/projects';
import { resourcesApi } from './api/resources';
import { schedulesApi } from './api/schedules';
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
};

contextBridge.exposeInMainWorld('api', api);
