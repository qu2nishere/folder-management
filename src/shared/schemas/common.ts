import { z } from 'zod';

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

/**
 * Preserves Markdown indentation & formatting while treating blank-only strings as null.
 */
export const optionalMarkdownField = (maxLength: number) =>
  z
    .string()
    .max(maxLength, `Tối đa ${maxLength} ký tự`)
    .transform((val) => (val.trim() === '' ? null : val.replace(/\r\n/g, '\n')))
    .nullable()
    .optional();

export const optionalUuidField = (label: string) =>
  z
    .union([z.string().uuid(`${label} không hợp lệ`), z.literal(''), z.null()])
    .transform((val) => (val === '' ? null : val))
    .optional();
