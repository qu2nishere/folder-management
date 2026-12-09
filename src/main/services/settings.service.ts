import path from 'node:path';
import type { ShellAdapter } from '@main/adapters/shell';
import {
  createNoopShortcutAdapter,
  type GlobalShortcutAdapter,
} from '@main/adapters/shortcut';
import type { SettingsRepository } from '@main/repositories';
import { AppError } from '@main/security';
import {
  DEFAULT_GLOBAL_SHORTCUT,
  formatAcceleratorForDisplay,
  validateAccelerator,
} from '@shared/domain';
import { updateSettingsSchema, type UpdateSettingsInput } from '@shared/schemas';
import {
  APP_LANGUAGES,
  THEME_PREFERENCES,
  type AppLanguage,
  type AppSettings,
  type GlobalShortcutStatus,
  type ThemePreference,
} from '@shared/types';

export const SETTING_KEYS = {
  THEME: 'theme',
  LANGUAGE: 'language',
  LAST_BACKUP_AT: 'last_backup_at',
  GLOBAL_SHORTCUT: 'global_shortcut',
  GLOBAL_SHORTCUT_ENABLED: 'global_shortcut_enabled',
} as const;

export interface SettingsServiceConfig {
  dbPath: string;
  appVersion: string;
}

export class SettingsService {
  private readonly shortcutAdapter: GlobalShortcutAdapter;
  private onShortcutTrigger: () => void = () => undefined;
  private activeAccelerator: string | null = null;
  private shortcutStatus: GlobalShortcutStatus = 'DISABLED';

  constructor(
    private readonly settingsRepo: SettingsRepository,
    private readonly shellAdapter: ShellAdapter,
    private readonly config: SettingsServiceConfig,
    shortcutAdapter?: GlobalShortcutAdapter,
  ) {
    this.shortcutAdapter = shortcutAdapter ?? createNoopShortcutAdapter();
  }

  initializeShortcut(onTrigger: () => void): GlobalShortcutStatus {
    this.onShortcutTrigger = onTrigger;
    const { globalShortcut, globalShortcutEnabled } = this.readShortcutConfig();

    if (this.activeAccelerator) {
      this.shortcutAdapter.unregister(this.activeAccelerator);
      this.activeAccelerator = null;
    }

    if (!globalShortcutEnabled) {
      this.shortcutStatus = 'DISABLED';
      return this.shortcutStatus;
    }

    const validated = validateAccelerator(globalShortcut);
    if (!validated.valid) {
      this.shortcutStatus = 'INVALID';
      return this.shortcutStatus;
    }

    const ok = this.shortcutAdapter.register(validated.normalized, this.onShortcutTrigger);
    if (ok) {
      this.activeAccelerator = validated.normalized;
      this.shortcutStatus = 'REGISTERED';
    } else {
      this.shortcutStatus = 'CONFLICT';
    }
    return this.shortcutStatus;
  }

  disposeShortcut(): void {
    this.shortcutAdapter.unregisterAll();
    this.activeAccelerator = null;
  }

  get(): AppSettings {
    const rawTheme = this.settingsRepo.get(SETTING_KEYS.THEME);
    const theme: ThemePreference =
      rawTheme && (THEME_PREFERENCES as readonly string[]).includes(rawTheme)
        ? (rawTheme as ThemePreference)
        : 'light';

    const rawLang = this.settingsRepo.get(SETTING_KEYS.LANGUAGE);
    const language: AppLanguage =
      rawLang && (APP_LANGUAGES as readonly string[]).includes(rawLang)
        ? (rawLang as AppLanguage)
        : 'vi';

    const lastBackupAt = this.settingsRepo.get(SETTING_KEYS.LAST_BACKUP_AT);
    const { globalShortcut, globalShortcutEnabled } = this.readShortcutConfig();

    const dataDir =
      this.config.dbPath === ':memory:'
        ? ':memory:'
        : path.dirname(path.resolve(this.config.dbPath));

    return {
      theme,
      language,
      dataDir,
      dbPath: this.config.dbPath,
      appVersion: this.config.appVersion,
      lastBackupAt,
      globalShortcut,
      globalShortcutEnabled,
      globalShortcutStatus: globalShortcutEnabled ? this.shortcutStatus : 'DISABLED',
    };
  }

  update(rawInput: UpdateSettingsInput): AppSettings {
    const input = updateSettingsSchema.parse(rawInput);
    const now = new Date().toISOString();

    if (input.theme !== undefined) {
      this.settingsRepo.set(SETTING_KEYS.THEME, input.theme, now);
    }

    if (input.language !== undefined) {
      this.settingsRepo.set(SETTING_KEYS.LANGUAGE, input.language, now);
    }

    if (
      input.globalShortcut !== undefined ||
      input.globalShortcutEnabled !== undefined
    ) {
      const current = this.readShortcutConfig();
      const nextEnabled = input.globalShortcutEnabled ?? current.globalShortcutEnabled;
      const nextRawShortcut = input.globalShortcut ?? current.globalShortcut;

      if (!nextEnabled) {
        if (this.activeAccelerator) {
          this.shortcutAdapter.unregister(this.activeAccelerator);
          this.activeAccelerator = null;
        }
        this.shortcutStatus = 'DISABLED';
        this.settingsRepo.set(SETTING_KEYS.GLOBAL_SHORTCUT_ENABLED, 'false', now);
        if (input.globalShortcut !== undefined && nextRawShortcut) {
          const check = validateAccelerator(nextRawShortcut);
          if (check.valid) {
            this.settingsRepo.set(SETTING_KEYS.GLOBAL_SHORTCUT, check.normalized, now);
          }
        }
      } else {
        const check = validateAccelerator(nextRawShortcut);
        if (!check.valid) {
          throw new AppError(
            'VALIDATION_ERROR',
            check.message ?? 'Tổ hợp phím tắt toàn cục không hợp lệ',
          );
        }

        const prevAccelerator = this.activeAccelerator;
        if (prevAccelerator) {
          this.shortcutAdapter.unregister(prevAccelerator);
          this.activeAccelerator = null;
        }

        const registered = this.shortcutAdapter.register(
          check.normalized,
          this.onShortcutTrigger,
        );

        if (!registered) {
          // Restore previously working shortcut so we don't leave user worse off
          if (prevAccelerator) {
            const restored = this.shortcutAdapter.register(
              prevAccelerator,
              this.onShortcutTrigger,
            );
            if (restored) {
              this.activeAccelerator = prevAccelerator;
              this.shortcutStatus = 'REGISTERED';
            } else {
              this.shortcutStatus = 'CONFLICT';
            }
          } else {
            this.shortcutStatus = 'CONFLICT';
          }

          throw new AppError(
            'CONFLICT',
            `Phím tắt ${formatAcceleratorForDisplay(check.normalized)} đang xung đột với một ứng dụng khác trên Windows. Vui lòng chọn tổ hợp phím khác.`,
          );
        }

        this.activeAccelerator = check.normalized;
        this.shortcutStatus = 'REGISTERED';
        this.settingsRepo.set(SETTING_KEYS.GLOBAL_SHORTCUT, check.normalized, now);
        this.settingsRepo.set(SETTING_KEYS.GLOBAL_SHORTCUT_ENABLED, 'true', now);
      }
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

  private readShortcutConfig(): {
    globalShortcut: string;
    globalShortcutEnabled: boolean;
  } {
    const rawShortcut = this.settingsRepo.get(SETTING_KEYS.GLOBAL_SHORTCUT);
    const rawEnabled = this.settingsRepo.get(SETTING_KEYS.GLOBAL_SHORTCUT_ENABLED);
    return {
      globalShortcut: rawShortcut || DEFAULT_GLOBAL_SHORTCUT,
      globalShortcutEnabled: rawEnabled !== 'false',
    };
  }
}
