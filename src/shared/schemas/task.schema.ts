import { z } from 'zod';
import { TASK_PRIORITIES, TASK_STATUSES, TASK_VIEWS } from '../types/domain';
import {
  optionalIsoDateField,
  optionalMarkdownField,
  optionalUuidField,
} from './common';
import { isValidIsoDate } from './project.schema';

export const taskStatusSchema = z.enum(TASK_STATUSES);
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);
export const taskViewSchema = z.enum(TASK_VIEWS);

export const taskIdSchema = z.object({
  id: z.string().uuid('Task ID không hợp lệ'),
});

export const taskListFilterSchema = z
  .object({
    view: taskViewSchema.optional().default('ALL'),
    projectId: z.string().uuid('Project ID không hợp lệ').optional(),
    standaloneOnly: z.boolean().optional(),
    milestoneId: z.string().uuid('Milestone ID không hợp lệ').optional(),
    categoryId: z.string().uuid('Category ID không hợp lệ').optional(),
    status: z.union([taskStatusSchema, z.literal('ALL')]).optional(),
    priority: z.union([taskPrioritySchema, z.literal('ALL')]).optional(),
    search: z.string().trim().max(200).optional(),
    sortBy: z
      .enum(['dueDate', 'priority', 'updatedAt', 'createdAt', 'title'])
      .optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    localToday: z
      .string()
      .refine((v) => isValidIsoDate(v), {
        message: 'localToday phải có định dạng YYYY-MM-DD',
      })
      .optional(),
  })
  .optional()
  .default({ view: 'ALL' });

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Tiêu đề công việc không được để trống')
    .max(200, 'Tiêu đề công việc tối đa 200 ký tự'),
  description: optionalMarkdownField(50000),
  projectId: optionalUuidField('Project ID'),
  milestoneId: optionalUuidField('Milestone ID'),
  categoryId: optionalUuidField('Category ID'),
  status: taskStatusSchema.optional().default('TODO'),
  priority: taskPrioritySchema.optional().default('MEDIUM'),
  dueDate: optionalIsoDateField,
  resourceIds: z
    .array(z.string().uuid('Resource ID không hợp lệ'))
    .max(50, 'Tối đa 50 tài nguyên cho một công việc')
    .optional(),
});

export const updateTaskSchema = z.object({
  id: z.string().uuid('Task ID không hợp lệ'),
  title: z
    .string()
    .trim()
    .min(1, 'Tiêu đề công việc không được để trống')
    .max(200, 'Tiêu đề công việc tối đa 200 ký tự')
    .optional(),
  description: optionalMarkdownField(50000),
  projectId: optionalUuidField('Project ID'),
  milestoneId: optionalUuidField('Milestone ID'),
  categoryId: optionalUuidField('Category ID'),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: optionalIsoDateField,
});

export const taskResourceLinkSchema = z.object({
  taskId: z.string().uuid('Task ID không hợp lệ'),
  resourceId: z.string().uuid('Resource ID không hợp lệ'),
});

export type TaskListFilterInput = z.input<typeof taskListFilterSchema>;
export type TaskListFilter = z.output<typeof taskListFilterSchema>;
export type CreateTaskInput = z.input<typeof createTaskSchema>;
export type UpdateTaskInput = z.input<typeof updateTaskSchema>;
export type TaskResourceLinkInput = z.input<typeof taskResourceLinkSchema>;
