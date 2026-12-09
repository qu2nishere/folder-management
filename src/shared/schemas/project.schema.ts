import { z } from 'zod';
import { PROJECT_STATUSES } from '../types/domain';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const optionalIsoDateSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || isValidIsoDate(val), {
    message: 'Ngày phải có định dạng hợp lệ YYYY-MM-DD',
  })
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

const optionalTextSchema = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Tối đa ${maxLength} ký tự`)
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional();

export const projectStatusSchema = z.enum(PROJECT_STATUSES);

export const projectIdSchema = z.object({
  id: z.string().uuid('Project ID không hợp lệ'),
});

export const projectListFilterSchema = z
  .object({
    search: z.string().trim().max(200).optional(),
    status: z.union([projectStatusSchema, z.literal('ALL')]).optional(),
    includeArchived: z.boolean().optional(),
    sortBy: z.enum(['updatedAt', 'name', 'dueDate', 'createdAt']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  })
  .optional()
  .default({});

export const createProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Tên dự án không được để trống')
      .max(120, 'Tên dự án tối đa 120 ký tự'),
    description: optionalTextSchema(2000),
    status: projectStatusSchema.optional().default('PLANNED'),
    rootPath: optionalTextSchema(1000),
    color: optionalTextSchema(32),
    isPinned: z.boolean().optional().default(false),
    startDate: optionalIsoDateSchema,
    dueDate: optionalIsoDateSchema,
  })
  .refine(
    (data) => {
      if (data.startDate && data.dueDate) {
        return data.dueDate >= data.startDate;
      }
      return true;
    },
    {
      message: 'Ngày hạn hoàn thành không được trước ngày bắt đầu',
      path: ['dueDate'],
    },
  );

export const updateProjectSchema = z
  .object({
    id: z.string().uuid('Project ID không hợp lệ'),
    name: z
      .string()
      .trim()
      .min(1, 'Tên dự án không được để trống')
      .max(120, 'Tên dự án tối đa 120 ký tự')
      .optional(),
    description: optionalTextSchema(2000),
    status: projectStatusSchema.optional(),
    rootPath: optionalTextSchema(1000),
    color: optionalTextSchema(32),
    isPinned: z.boolean().optional(),
    startDate: optionalIsoDateSchema,
    dueDate: optionalIsoDateSchema,
  })
  .refine(
    (data) => {
      if (data.startDate && data.dueDate) {
        return data.dueDate >= data.startDate;
      }
      return true;
    },
    {
      message: 'Ngày hạn hoàn thành không được trước ngày bắt đầu',
      path: ['dueDate'],
    },
  );

export type ProjectListFilterInput = z.input<typeof projectListFilterSchema>;
export type ProjectListFilter = z.output<typeof projectListFilterSchema>;
export type CreateProjectInput = z.input<typeof createProjectSchema>;
export type UpdateProjectInput = z.input<typeof updateProjectSchema>;
