import type { TrustedSenderConfig } from '@main/security';
import type { MilestoneService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type {
  CreateMilestoneInput,
  MilestoneListFilterInput,
  UpdateMilestoneInput,
} from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerMilestoneIpc(
  milestoneService: MilestoneService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.MILESTONES_LIST,
    senderConfig,
    (filter?: MilestoneListFilterInput) => milestoneService.list(filter),
  );

  registerSecureHandler(
    IPC_CHANNELS.MILESTONES_CREATE,
    senderConfig,
    (input: CreateMilestoneInput) => milestoneService.create(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.MILESTONES_UPDATE,
    senderConfig,
    (input: UpdateMilestoneInput) => milestoneService.update(input),
  );

  registerSecureHandler(IPC_CHANNELS.MILESTONES_DELETE, senderConfig, (id: string) =>
    milestoneService.delete(id),
  );
}
