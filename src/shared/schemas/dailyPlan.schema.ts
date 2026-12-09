import { z } from 'zod';
import { optionalTextField } from './common';
import { isValidIsoDate } from './project.schema';

const isoDateSchema = z.string().refine((v) => isValidIsoDate(v), {
  message: 'Ngày kế hoạch phải có định dạng YYYY-MM-DD',
});

export const dailyPlanItemIdSchema = z.object({
  id: z.string().uuid('DailyPlanItem ID không hợp lệ'),
});

export const dailyPlanGetSchema = z
  .object({
    planDate: isoDateSchema.optional(),
  })
  .optional()
  .default({});

export const dailyPlanAddTaskSchema = z.object({
  planDate: isoDateSchema,
  taskId: z.string().uuid('Task ID không hợp lệ'),
  note: optionalTextField(500),
});

export const dailyPlanUpdateItemSchema = z.object({
  id: z.string().uuid('DailyPlanItem ID không hợp lệ'),
  note: optionalTextField(500),
  position: z.number().int().min(0).optional(),
});

export const dailyPlanReorderSchema = z.object({
  planDate: isoDateSchema,
  orderedItemIds: z.array(z.string().uuid('DailyPlanItem ID không hợp lệ')),
});

export type DailyPlanGetInput = z.input<typeof dailyPlanGetSchema>;
export type DailyPlanAddTaskInput = z.input<typeof dailyPlanAddTaskSchema>;
export type DailyPlanUpdateItemInput = z.input<typeof dailyPlanUpdateItemSchema>;
export type DailyPlanReorderInput = z.input<typeof dailyPlanReorderSchema>;
