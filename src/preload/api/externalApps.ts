import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type { CreateExternalAppInput, OpenWithAppInput } from '@shared/schemas';

export const externalAppsApi: ProjectHubApi['externalApps'] = {
  list: () => ipcRenderer.invoke(IPC_CHANNELS.EXTERNAL_APPS_LIST),
  create: (input: CreateExternalAppInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.EXTERNAL_APPS_CREATE, input),
  delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.EXTERNAL_APPS_DELETE, id),
  pickExecutable: () => ipcRenderer.invoke(IPC_CHANNELS.EXTERNAL_APPS_PICK_EXECUTABLE),
  open: (input: OpenWithAppInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.EXTERNAL_APPS_OPEN, input),
};
