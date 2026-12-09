import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type { BackupExportInput, BackupImportInput } from '@shared/schemas';

export const backupApi: ProjectHubApi['backup'] = {
  export: (input?: BackupExportInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.BACKUP_EXPORT, input),
  import: (input?: BackupImportInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.BACKUP_IMPORT, input),
};
