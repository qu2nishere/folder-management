import type { TrustedSenderConfig } from '@main/security';
import type { DailyPlanService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type {
  DailyPlanAddTaskInput,
  DailyPlanGetInput,
  DailyPlanReorderInput,
  DailyPlanUpdateItemInput,
} from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerDailyPlanIpc(
  dailyPlanService: DailyPlanService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.DAILY_PLAN_GET,
    senderConfig,
    (input?: DailyPlanGetInput) => dailyPlanService.get(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.DAILY_PLAN_ADD_TASK,
    senderConfig,
    (input: DailyPlanAddTaskInput) => dailyPlanService.addTask(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.DAILY_PLAN_UPDATE_ITEM,
    senderConfig,
    (input: DailyPlanUpdateItemInput) => dailyPlanService.updateItem(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.DAILY_PLAN_REORDER,
    senderConfig,
    (input: DailyPlanReorderInput) => dailyPlanService.reorder(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.DAILY_PLAN_REMOVE_ITEM,
    senderConfig,
    (id: string) => dailyPlanService.removeItem(id),
  );
}
