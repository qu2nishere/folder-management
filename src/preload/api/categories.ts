import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type { CreateCategoryInput, UpdateCategoryInput } from '@shared/schemas';

export const categoriesApi: ProjectHubApi['categories'] = {
  list: () => ipcRenderer.invoke(IPC_CHANNELS.CATEGORIES_LIST),
  create: (input: CreateCategoryInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.CATEGORIES_CREATE, input),
  update: (input: UpdateCategoryInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.CATEGORIES_UPDATE, input),
  delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.CATEGORIES_DELETE, id),
};
