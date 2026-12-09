import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type { GitStatusInput } from '@shared/schemas';

export const gitApi: ProjectHubApi['git'] = {
  getStatus: (input: GitStatusInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_STATUS, input),
};
