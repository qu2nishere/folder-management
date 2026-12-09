import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type { DashboardSummaryInput } from '@shared/schemas';

export const dashboardApi: ProjectHubApi['dashboard'] = {
  getSummary: (input?: DashboardSummaryInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.DASHBOARD_GET_SUMMARY, input),
};
