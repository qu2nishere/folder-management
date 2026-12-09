import { ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ProjectHubApi } from '@shared/contracts';
import type {
  CreateNoteInput,
  NoteListFilterInput,
  UpdateNoteInput,
} from '@shared/schemas';

export const notesApi: ProjectHubApi['notes'] = {
  list: (filter: NoteListFilterInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.NOTES_LIST, filter),
  create: (input: CreateNoteInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.NOTES_CREATE, input),
  update: (input: UpdateNoteInput) =>
    ipcRenderer.invoke(IPC_CHANNELS.NOTES_UPDATE, input),
  delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.NOTES_DELETE, id),
};
