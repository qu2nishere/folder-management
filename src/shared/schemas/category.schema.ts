import { z } from 'zod';
import { optionalTextField } from './common';

export const categoryIdSchema = z.object({
  id: z.string().uuid('Category ID không hợp lệ'),
});

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Tên danh mục không được để trống')
    .max(80, 'Tên danh mục tối đa 80 ký tự'),
  color: optionalTextField(32),
});

export const updateCategorySchema = z.object({
  id: z.string().uuid('Category ID không hợp lệ'),
  name: z
    .string()
    .trim()
    .min(1, 'Tên danh mục không được để trống')
    .max(80, 'Tên danh mục tối đa 80 ký tự')
    .optional(),
  color: optionalTextField(32),
});

export type CreateCategoryInput = z.input<typeof createCategorySchema>;
export type UpdateCategoryInput = z.input<typeof updateCategorySchema>;
