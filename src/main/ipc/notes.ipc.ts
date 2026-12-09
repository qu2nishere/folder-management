import type { TrustedSenderConfig } from '@main/security';
import type { NoteService } from '@main/services';
import { IPC_CHANNELS } from '@shared/contracts';
import type {
  CreateNoteInput,
  NoteListFilterInput,
  UpdateNoteInput,
} from '@shared/schemas';
import { registerSecureHandler } from './register';

export function registerNoteIpc(
  noteService: NoteService,
  senderConfig: TrustedSenderConfig,
): void {
  registerSecureHandler(
    IPC_CHANNELS.NOTES_LIST,
    senderConfig,
    (filter: NoteListFilterInput) => noteService.list(filter),
  );

  registerSecureHandler(
    IPC_CHANNELS.NOTES_CREATE,
    senderConfig,
    (input: CreateNoteInput) => noteService.create(input),
  );

  registerSecureHandler(
    IPC_CHANNELS.NOTES_UPDATE,
    senderConfig,
    (input: UpdateNoteInput) => noteService.update(input),
  );

  registerSecureHandler(IPC_CHANNELS.NOTES_DELETE, senderConfig, (id: string) =>
    noteService.delete(id),
  );
}
