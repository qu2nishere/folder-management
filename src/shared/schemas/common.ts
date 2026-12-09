import { z } from 'zod';
import { isValidIsoDate } from './project.schema';

export const optionalIsoDateField = z
  .string()
  .trim()
  .refine((val) => val === '' || isValidIsoDate(val), {
    message: 'Ngày phải có định dạng hợp lệ YYYY-MM-DD',
  })
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

export const optionalTextField = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Tối đa ${maxLength} ký tự`)
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional();

export const optionalUuidField = (label: string) =>
  z
    .union([z.string().uuid(`${label} không hợp lệ`), z.literal(''), z.null()])
    .transform((val) => (val === '' ? null : val))
    .optional();
