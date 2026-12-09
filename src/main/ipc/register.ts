import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import {
  AppError,
  assertTrustedSender,
  fail,
  ok,
  type TrustedSenderConfig,
} from '@main/security';
import type { ApiResult, IpcChannel } from '@shared/contracts';

export function registerSecureHandler<TInput, TOutput>(
  channel: IpcChannel,
  senderConfig: TrustedSenderConfig,
  handler: (payload: TInput, event: IpcMainInvokeEvent) => Promise<TOutput> | TOutput,
): void {
  ipcMain.removeHandler(channel);
  ipcMain.handle(
    channel,
    async (event: IpcMainInvokeEvent, payload: TInput): Promise<ApiResult<TOutput>> => {
      try {
        if (!assertTrustedSender(event, senderConfig)) {
          throw new AppError(
            'FORBIDDEN_SENDER',
            'Yêu cầu IPC bị từ chối vì nguồn gửi không hợp lệ',
          );
        }
        const data = await handler(payload, event);
        return ok(data);
      } catch (error) {
        return fail(error);
      }
    },
  );
}
