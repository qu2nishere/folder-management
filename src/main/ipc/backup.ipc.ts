import type { TrustedSenderConfig } from '@main/security';
import type { BackupService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type { BackupExportInput, BackupImportInput } from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerBackupIpc(
  backupService: BackupService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.BACKUP_EXPORT,
    senderConfig,
    (input?: BackupExportInput) => backupService.exportBackup(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.BACKUP_IMPORT,
    senderConfig,
    (input?: BackupImportInput) => backupService.importBackup(input),
  );
}
