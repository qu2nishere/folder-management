import { z } from 'zod';
import { optionalTextField, optionalUuidField } from './common';

const isoTimestampSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Thời gian không hợp lệ (cần định dạng ISO 8601)',
  })
  .transform((val) => new Date(val).toISOString());

export const scheduleIdSchema = z.object({
  id: z.string().uuid('Schedule ID không hợp lệ'),
});

export const scheduleListFilterSchema = z
  .object({
    from: isoTimestampSchema.optional(),
    to: isoTimestampSchema.optional(),
    projectId: z.string().uuid('Project ID không hợp lệ').optional(),
  })
  .optional()
  .default({});

export const createScheduleSchema = z
  .object({
    projectId: optionalUuidField('Project ID'),
    title: z
      .string()
      .trim()
      .min(1, 'Tiêu đề sự kiện không được để trống')
      .max(200, 'Tiêu đề sự kiện tối đa 200 ký tự'),
    description: optionalTextField(2000),
    startAt: isoTimestampSchema,
    endAt: isoTimestampSchema,
  })
  .refine((data) => Date.parse(data.endAt) > Date.parse(data.startAt), {
    message: 'Thời gian kết thúc phải sau thời gian bắt đầu',
    path: ['endAt'],
  });

export const updateScheduleSchema = z
  .object({
    id: z.string().uuid('Schedule ID không hợp lệ'),
    projectId: optionalUuidField('Project ID'),
    title: z
      .string()
      .trim()
      .min(1, 'Tiêu đề sự kiện không được để trống')
      .max(200, 'Tiêu đề sự kiện tối đa 200 ký tự')
      .optional(),
    description: optionalTextField(2000),
    startAt: isoTimestampSchema.optional(),
    endAt: isoTimestampSchema.optional(),
  })
  .refine(
    (data) => {
      if (data.startAt && data.endAt) {
        return Date.parse(data.endAt) > Date.parse(data.startAt);
      }
      return true;
    },
    {
      message: 'Thời gian kết thúc phải sau thời gian bắt đầu',
      path: ['endAt'],
    },
  );

export type ScheduleListFilterInput = z.input<typeof scheduleListFilterSchema>;
export type ScheduleListFilter = z.output<typeof scheduleListFilterSchema>;
export type CreateScheduleInput = z.input<typeof createScheduleSchema>;
export type UpdateScheduleInput = z.input<typeof updateScheduleSchema>;
