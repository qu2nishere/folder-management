import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type {
  CreateProjectInput,
  ProjectListFilterInput,
  UpdateProjectInput,
} from '@shared/schemas';

export const projectsApi: ProjectHubApi['projects'] = {
  list: (filter?: ProjectListFilterInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECTS_LIST, filter),
  get: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.PROJECTS_GET, id),
  create: (input: CreateProjectInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECTS_CREATE, input),
  update: (input: UpdateProjectInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECTS_UPDATE, input),
  archive: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.PROJECTS_ARCHIVE, id),
  delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.PROJECTS_DELETE, id),
  openRootFolder: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECTS_OPEN_ROOT_FOLDER, id),
};
