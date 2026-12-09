import type { TrustedSenderConfig } from '@main/security';
import type { GitService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type { GitStatusInput } from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerGitIpc(
  gitService: GitService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.GIT_GET_STATUS,
    senderConfig,
    (input: GitStatusInput) => gitService.getStatus(input),
  );
}
