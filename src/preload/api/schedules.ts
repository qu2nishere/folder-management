import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type {
  CreateScheduleInput,
  ScheduleListFilterInput,
  UpdateScheduleInput,
} from '@shared/schemas';

export const schedulesApi: ProjectHubApi['schedules'] = {
  list: (filter?: ScheduleListFilterInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.SCHEDULES_LIST, filter),
  create: (input: CreateScheduleInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.SCHEDULES_CREATE, input),
  update: (input: UpdateScheduleInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.SCHEDULES_UPDATE, input),
  delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.SCHEDULES_DELETE, id),
};
