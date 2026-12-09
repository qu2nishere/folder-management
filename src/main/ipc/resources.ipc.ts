import type { TrustedSenderConfig } from '@main/security';
import type { ResourceService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type {
  CheckResourceInput,
  CreateResourceInput,
  PickResourceInput,
  ResourceListFilterInput,
  UpdateResourceInput,
} from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerResourceIpc(
  resourceService: ResourceService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_LIST,
    senderConfig,
    (filter: ResourceListFilterInput) => resourceService.list(filter),
  );

  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_CREATE,
    senderConfig,
    (input: CreateResourceInput) => resourceService.create(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_UPDATE,
    senderConfig,
    (input: UpdateResourceInput) => resourceService.update(input),
  );

  registerSecureHandler(IPC_CHANNELS.RESOURCES_DELETE, senderConfig, (id: string) =>
    resourceService.delete(id),
  );

  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_PICK,
    senderConfig,
    (input: PickResourceInput) => resourceService.pick(input),
  );

  registerSecureHandler(IPC_CHANNELS.RESOURCES_OPEN, senderConfig, (id: string) =>
    resourceService.open(id),
  );

  registerSecureHandler(IPC_CHANNELS.RESOURCES_REVEAL, senderConfig, (id: string) =>
    resourceService.reveal(id),
  );

  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_CHECK,
    senderConfig,
    (input: CheckResourceInput) => resourceService.check(input),
  );
}
