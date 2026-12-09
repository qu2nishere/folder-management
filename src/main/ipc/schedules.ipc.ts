import type { TrustedSenderConfig } from '@main/security';
import type { ScheduleService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type {
  CreateScheduleInput,
  ScheduleListFilterInput,
  UpdateScheduleInput,
} from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerScheduleIpc(
  scheduleService: ScheduleService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.SCHEDULES_LIST,
    senderConfig,
    (filter?: ScheduleListFilterInput) => scheduleService.list(filter),
  );

  registerSecureHandler(
    IPC_CHANNELS.SCHEDULES_CREATE,
    senderConfig,
    (input: CreateScheduleInput) => scheduleService.create(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.SCHEDULES_UPDATE,
    senderConfig,
    (input: UpdateScheduleInput) => scheduleService.update(input),
  );

  registerSecureHandler(IPC_CHANNELS.SCHEDULES_DELETE, senderConfig, (id: string) =>
    scheduleService.delete(id),
  );
}
