import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type { UpdateSettingsInput } from '@shared/schemas';

export const settingsApi: ProjectHubApi['settings'] = {
  get: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  update: (input: UpdateSettingsInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE, input),
  openDataDir: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_OPEN_DATA_DIR),
};
