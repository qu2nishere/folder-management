import type { TrustedSenderConfig } from '@main/security';
import type { SettingsService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type { UpdateSettingsInput } from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerSettingsIpc(
  settingsService: SettingsService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(IPC_CHANNELS.SETTINGS_GET, senderConfig, () =>
    settingsService.get(),
  );

  registerSecureHandler(
    IPC_CHANNELS.SETTINGS_UPDATE,
    senderConfig,
    (input: UpdateSettingsInput) => settingsService.update(input),
  );

  registerSecureHandler(IPC_CHANNELS.SETTINGS_OPEN_DATA_DIR, senderConfig, () =>
    settingsService.openDataDir(),
  );
}
