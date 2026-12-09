import type { TrustedSenderConfig } from '@main/security';
import type { ResourceService, TaskService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type {
  CheckResourceInput,
  ConvertToRelativeInput,
  CreateResourceInput,
  OpenBatchResourcesInput,
  PickResourceInput,
  ResourceListFilterInput,
  TaskResourceLinkInput,
  UpdateResourceInput,
} from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerResourceIpc(
  resourceService: ResourceService,
  taskService: TaskService,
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

  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_OPEN_BATCH,
    senderConfig,
    (input: OpenBatchResourcesInput) => resourceService.openBatch(input),
  );

  registerSecureHandler(IPC_CHANNELS.RESOURCES_REVEAL, senderConfig, (id: string) =>
    resourceService.reveal(id),
  );

  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_CHECK,
    senderConfig,
    (input: CheckResourceInput) => resourceService.check(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_ATTACH_TO_TASK,
    senderConfig,
    (input: TaskResourceLinkInput) => taskService.attachResource(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_DETACH_FROM_TASK,
    senderConfig,
    (input: TaskResourceLinkInput) => taskService.detachResource(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.RESOURCES_CONVERT_TO_RELATIVE,
    senderConfig,
    (input: ConvertToRelativeInput) =>
      resourceService.convertProjectResourcesToRelative(input),
  );
}
