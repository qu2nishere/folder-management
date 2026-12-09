import { randomUUID } from 'node:crypto';
import type { NoteRepository, ProjectRepository } from '@main/repositories';
import { AppError } from '@main/security';
import {
  createNoteSchema,
  noteIdSchema,
  noteListFilterSchema,
  updateNoteSchema,
  type CreateNoteInput,
  type NoteListFilterInput,
  type UpdateNoteInput,
} from '@shared/schemas';
import type { Note } from '@shared/types';

export class NoteService {
  constructor(
    private readonly noteRepo: NoteRepository,
    private readonly projectRepo: ProjectRepository,
  ) {}

  list(rawFilter: NoteListFilterInput): Note[] {
    const filter = noteListFilterSchema.parse(rawFilter);
    return this.noteRepo.listByProject(filter.projectId, filter.search);
  }

  create(rawInput: CreateNoteInput): Note {
    const input = createNoteSchema.parse(rawInput);
    const project = this.projectRepo.findById(input.projectId);
    if (!project) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy dự án để tạo ghi chú');
    }

    const now = new Date().toISOString();
    return this.noteRepo.create({
      id: randomUUID(),
      projectId: input.projectId,
      title: input.title,
      content: input.content,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(rawInput: UpdateNoteInput): Note {
    const input = updateNoteSchema.parse(rawInput);
    const existing = this.noteRepo.findById(input.id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy ghi chú để cập nhật');
    }

    const updated = this.noteRepo.update(input.id, {
      title: input.title,
      content: input.content,
      updatedAt: new Date().toISOString(),
    });
    if (!updated) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy ghi chú để cập nhật');
    }
    return updated;
  }

  delete(id: string): { id: string } {
    const parsed = noteIdSchema.parse({ id });
    const deleted = this.noteRepo.hardDelete(parsed.id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy ghi chú để xóa');
    }
    return { id: parsed.id };
  }
}
