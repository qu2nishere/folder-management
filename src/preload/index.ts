import { contextBridge } from 'electron';
import type { ProjectHubApi } from '@shared/contracts';
import { projectsApi } from './api/projects';
import { resourcesApi } from './api/resources';

const api: ProjectHubApi = {
  projects: projectsApi,
  resources: resourcesApi,
};

contextBridge.exposeInMainWorld('api', api);
