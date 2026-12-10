import type { TrustedSenderConfig } from '@main/security';
import type { ExternalAppService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type { CreateExternalAppInput, OpenWithAppInput } from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerExternalAppsIpc(
  externalAppService: ExternalAppService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(IPC_CHANNELS.EXTERNAL_APPS_LIST, senderConfig, () =>
    externalAppService.list(),
  );

  registerSecureHandler(
    IPC_CHANNELS.EXTERNAL_APPS_CREATE,
    senderConfig,
    (input: CreateExternalAppInput) => externalAppService.create(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.EXTERNAL_APPS_DELETE,
    senderConfig,
    (id: string) => externalAppService.delete(id),
  );

  registerSecureHandler(IPC_CHANNELS.EXTERNAL_APPS_PICK_EXECUTABLE, senderConfig, () =>
    externalAppService.pickExecutable(),
  );

  registerSecureHandler(
    IPC_CHANNELS.EXTERNAL_APPS_OPEN,
    senderConfig,
    (input: OpenWithAppInput) => externalAppService.open(input),
  );
}
