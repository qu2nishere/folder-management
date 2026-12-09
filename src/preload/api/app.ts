import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';

export const appEventsApi: ProjectHubApi['app'] = {
  onQuickAccessOpen(callback: () => void): () => void {
    const listener = () => callback();
    ipcRenderer.on(IPC_CHANNELS.APP_QUICK_ACCESS_TRIGGERED, listener);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.APP_QUICK_ACCESS_TRIGGERED, listener);
    };
  },
};
