import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type {
  CreateTaskInput,
  TaskListFilterInput,
  UpdateTaskInput,
} from '@shared/schemas';

export const tasksApi: ProjectHubApi['tasks'] = {
  list: (filter?: TaskListFilterInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.TASKS_LIST, filter),
  get: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.TASKS_GET, id),
  create: (input: CreateTaskInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.TASKS_CREATE, input),
  update: (input: UpdateTaskInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.TASKS_UPDATE, input),
  delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.TASKS_DELETE, id),
};
