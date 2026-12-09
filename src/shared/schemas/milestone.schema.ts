import { z } from 'zod';
import { MILESTONE_STATUSES } from '../types/domain';
import { optionalIsoDateField, optionalTextField } from './common';

export const milestoneStatusSchema = z.enum(MILESTONE_STATUSES);

export const milestoneIdSchema = z.object({
  id: z.string().uuid('Milestone ID không hợp lệ'),
});

export const milestoneListFilterSchema = z
  .object({
    projectId: z.string().uuid('Project ID không hợp lệ').optional(),
  })
  .optional()
  .default({});

export const createMilestoneSchema = z.object({
  projectId: z.string().uuid('Project ID không hợp lệ'),
  name: z
    .string()
    .trim()
    .min(1, 'Tên milestone không được để trống')
    .max(160, 'Tên milestone tối đa 160 ký tự'),
  description: optionalTextField(1500),
  status: milestoneStatusSchema.optional().default('PLANNED'),
  dueDate: optionalIsoDateField,
});

export const updateMilestoneSchema = z.object({
  id: z.string().uuid('Milestone ID không hợp lệ'),
  name: z
    .string()
    .trim()
    .min(1, 'Tên milestone không được để trống')
    .max(160, 'Tên milestone tối đa 160 ký tự')
    .optional(),
  description: optionalTextField(1500),
  status: milestoneStatusSchema.optional(),
  dueDate: optionalIsoDateField,
});

export type MilestoneListFilterInput = z.input<typeof milestoneListFilterSchema>;
export type CreateMilestoneInput = z.input<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.input<typeof updateMilestoneSchema>;
