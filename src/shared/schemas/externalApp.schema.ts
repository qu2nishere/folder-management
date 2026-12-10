import { z } from 'zod';

export function isValidWindowsAppExecutable(filePath: string): boolean {
  const trimmed = filePath.trim().toLowerCase();
  if (!trimmed) return false;
  return trimmed.endsWith('.exe');
}

export const createExternalAppSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Tên ứng dụng không được để trống')
    .max(100, 'Tên ứng dụng tối đa 100 ký tự'),
  executablePath: z
    .string()
    .trim()
    .min(1, 'Đường dẫn file .exe không được để trống')
    .max(1000, 'Đường dẫn quá dài')
    .refine(isValidWindowsAppExecutable, {
      message: 'Chỉ chấp nhận file ứng dụng có đuôi .exe',
    }),
  supportsFolder: z.boolean().default(true),
  supportsFile: z.boolean().default(true),
});

export const externalAppIdSchema = z.object({
  id: z.string().uuid('ID ứng dụng không hợp lệ'),
});

export const openWithAppSchema = z
  .object({
    appId: z.string().trim().min(1, 'Vui lòng chọn ứng dụng').max(120),
    projectId: z.string().uuid('ID dự án không hợp lệ').optional(),
    resourceId: z.string().uuid('ID tài nguyên không hợp lệ').optional(),
  })
  .refine(
    (data) =>
      (Boolean(data.projectId) && !data.resourceId) ||
      (!data.projectId && Boolean(data.resourceId)),
    {
      message: 'Cần chọn đúng 1 mục tiêu: dự án hoặc tài nguyên cục bộ',
    },
  );

export type CreateExternalAppInput = z.input<typeof createExternalAppSchema>;
export type OpenWithAppInput = z.input<typeof openWithAppSchema>;
