import type { TrustedSenderConfig } from '@main/security';
import type { DashboardService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type { DashboardSummaryInput } from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerDashboardIpc(
  dashboardService: DashboardService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.DASHBOARD_GET_SUMMARY,
    senderConfig,
    (input?: DashboardSummaryInput) => dashboardService.getSummary(input),
  );
}
