import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type {
  CheckResourceInput,
  ConvertToRelativeInput,
  CreateResourceInput,
  OpenBatchResourcesInput,
  PickResourceInput,
  ResourceListFilterInput,
  TaskResourceLinkInput,
  UpdateResourceInput,
} from '@shared/schemas';

export const resourcesApi: ProjectHubApi['resources'] = {
  list: (filter: ResourceListFilterInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_LIST, filter),
  create: (input: CreateResourceInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_CREATE, input),
  update: (input: UpdateResourceInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_UPDATE, input),
  delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_DELETE, id),
  pick: (input: PickResourceInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_PICK, input),
  open: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_OPEN, id),
  openBatch: (input: OpenBatchResourcesInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_OPEN_BATCH, input),
  reveal: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_REVEAL, id),
  check: (input: CheckResourceInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_CHECK, input),
  attachToTask: (input: TaskResourceLinkInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_ATTACH_TO_TASK, input),
  detachFromTask: (input: TaskResourceLinkInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_DETACH_FROM_TASK, input),
  convertToRelative: (input: ConvertToRelativeInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.RESOURCES_CONVERT_TO_RELATIVE, input),
};
