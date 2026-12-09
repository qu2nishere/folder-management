import { contextBridge } from 'electron';
import type { ProjectHubApi } from '@shared/contracts';
import { categoriesApi } from './api/categories';
import { milestonesApi } from './api/milestones';
import { projectsApi } from './api/projects';
import { resourcesApi } from './api/resources';
import { tasksApi } from './api/tasks';

const api: ProjectHubApi = {
  projects: projectsApi,
  resources: resourcesApi,
  tasks: tasksApi,
  milestones: milestonesApi,
  categories: categoriesApi,
};

contextBridge.exposeInMainWorld('api', api);
