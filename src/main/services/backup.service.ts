import {
  exportSqliteBackup,
  restoreSqliteBackup,
  type BackupDialogAdapter,
  type RestoreOptions,
} from '@main/adapters/backup';
import type { DatabaseContext } from '@main/database';
import type { SettingsService } from '@main/services/settings.service';
import {
  backupExportSchema,
  backupImportSchema,
  type BackupExportInput,
  type BackupImportInput,
} from '@shared/schemas';
import type { BackupExportResult, BackupImportResult } from '@shared/types';

export class BackupService {
  constructor(
    private readonly dbContext: DatabaseContext,
    private readonly settingsService: SettingsService,
    private readonly dialogAdapter: BackupDialogAdapter,
  ) {}

  async exportBackup(rawInput?: BackupExportInput): Promise<BackupExportResult> {
    const input = backupExportSchema.parse(rawInput);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const defaultName = `project-hub-backup-${dateStamp}.sqlite`;

    const destination =
      input.destinationPath ?? (await this.dialogAdapter.pickSavePath(defaultName));

    if (!destination) {
      return { canceled: true, path: null, exportedAt: null };
    }

    const exportedPath = await exportSqliteBackup(this.dbContext.db, destination);
    const exportedAt = new Date().toISOString();
    this.settingsService.recordLastBackupAt(exportedAt);

    return {
      canceled: false,
      path: exportedPath,
      exportedAt,
    };
  }

  async importBackup(
    rawInput?: BackupImportInput,
    restoreOptions?: RestoreOptions,
  ): Promise<BackupImportResult> {
    const input = backupImportSchema.parse(rawInput);
    const sourcePath = input.sourcePath ?? (await this.dialogAdapter.pickOpenPath());

    if (!sourcePath) {
      return {
        canceled: true,
        restoredFrom: null,
        preRestoreBackupPath: null,
        restoredAt: null,
      };
    }

    const { restoredFrom, preRestoreBackupPath } = await restoreSqliteBackup(
      this.dbContext,
      sourcePath,
      restoreOptions,
    );

    return {
      canceled: false,
      restoredFrom,
      preRestoreBackupPath,
      restoredAt: new Date().toISOString(),
    };
  }
}
