import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type {
  CreateMilestoneInput,
  MilestoneListFilterInput,
  UpdateMilestoneInput,
} from '@shared/schemas';

export const milestonesApi: ProjectHubApi['milestones'] = {
  list: (filter?: MilestoneListFilterInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.MILESTONES_LIST, filter),
  create: (input: CreateMilestoneInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.MILESTONES_CREATE, input),
  update: (input: UpdateMilestoneInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.MILESTONES_UPDATE, input),
  delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.MILESTONES_DELETE, id),
};
