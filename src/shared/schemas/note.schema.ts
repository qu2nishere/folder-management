import { z } from 'zod';

export const noteIdSchema = z.object({
  id: z.string().uuid('Note ID không hợp lệ'),
});

export const noteListFilterSchema = z.object({
  projectId: z.string().uuid('Project ID không hợp lệ'),
  search: z.string().trim().max(200).optional(),
});

export const createNoteSchema = z.object({
  projectId: z.string().uuid('Project ID không hợp lệ'),
  title: z
    .string()
    .trim()
    .min(1, 'Tiêu đề ghi chú không được để trống')
    .max(200, 'Tiêu đề ghi chú tối đa 200 ký tự'),
  content: z
    .string()
    .max(50000, 'Nội dung ghi chú quá dài')
    .optional()
    .default(''),
});

export const updateNoteSchema = z.object({
  id: z.string().uuid('Note ID không hợp lệ'),
  title: z
    .string()
    .trim()
    .min(1, 'Tiêu đề ghi chú không được để trống')
    .max(200, 'Tiêu đề ghi chú tối đa 200 ký tự')
    .optional(),
  content: z.string().max(50000, 'Nội dung ghi chú quá dài').optional(),
});

export type NoteListFilterInput = z.input<typeof noteListFilterSchema>;
export type CreateNoteInput = z.input<typeof createNoteSchema>;
export type UpdateNoteInput = z.input<typeof updateNoteSchema>;
