import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type {
  DailyPlanAddTaskInput,
  DailyPlanGetInput,
  DailyPlanReorderInput,
  DailyPlanUpdateItemInput,
} from '@shared/schemas';

export const dailyPlanApi: ProjectHubApi['dailyPlan'] = {
  get: (input?: DailyPlanGetInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.DAILY_PLAN_GET, input),
  addTask: (input: DailyPlanAddTaskInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.DAILY_PLAN_ADD_TASK, input),
  updateItem: (input: DailyPlanUpdateItemInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.DAILY_PLAN_UPDATE_ITEM, input),
  reorder: (input: DailyPlanReorderInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.DAILY_PLAN_REORDER, input),
  removeItem: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DAILY_PLAN_REMOVE_ITEM, id),
};
