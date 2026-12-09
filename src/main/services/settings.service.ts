import path from 'node:path';
import type { ShellAdapter } from '@main/adapters/shell';
import type { SettingsRepository } from '@main/repositories';
import { updateSettingsSchema, type UpdateSettingsInput } from '@shared/schemas';
import {
  THEME_PREFERENCES,
  type AppSettings,
  type ThemePreference,
} from '@shared/types';

export const SETTING_KEYS = {
  THEME: 'theme',
  LAST_BACKUP_AT: 'last_backup_at',
} as const;

export interface SettingsServiceConfig {
  dbPath: string;
  appVersion: string;
}

export class SettingsService {
  constructor(
    private readonly settingsRepo: SettingsRepository,
    private readonly shellAdapter: ShellAdapter,
    private readonly config: SettingsServiceConfig,
  ) {}

  get(): AppSettings {
    const rawTheme = this.settingsRepo.get(SETTING_KEYS.THEME);
    const theme: ThemePreference =
      rawTheme && (THEME_PREFERENCES as readonly string[]).includes(rawTheme)
        ? (rawTheme as ThemePreference)
        : 'light';

    const lastBackupAt = this.settingsRepo.get(SETTING_KEYS.LAST_BACKUP_AT);
    const dataDir =
      this.config.dbPath === ':memory:'
        ? ':memory:'
        : path.dirname(path.resolve(this.config.dbPath));

    return {
      theme,
      dataDir,
      dbPath: this.config.dbPath,
      appVersion: this.config.appVersion,
      lastBackupAt,
    };
  }

  update(rawInput: UpdateSettingsInput): AppSettings {
    const input = updateSettingsSchema.parse(rawInput);
    const now = new Date().toISOString();

    if (input.theme !== undefined) {
      this.settingsRepo.set(SETTING_KEYS.THEME, input.theme, now);
    }

    return this.get();
  }

  recordLastBackupAt(isoTimestamp: string): void {
    this.settingsRepo.set(SETTING_KEYS.LAST_BACKUP_AT, isoTimestamp, isoTimestamp);
  }

  async openDataDir(): Promise<{ path: string }> {
    const dataDir = path.dirname(path.resolve(this.config.dbPath));
    await this.shellAdapter.openLocalPath(dataDir, 'FOLDER');
    return { path: dataDir };
  }
}
