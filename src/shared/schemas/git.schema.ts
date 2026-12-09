import { z } from 'zod';

export const gitStatusInputSchema = z
  .object({
    projectId: z.string().uuid('Project ID không hợp lệ').optional(),
    resourceId: z.string().uuid('Resource ID không hợp lệ').optional(),
  })
  .refine((data) => Boolean(data.projectId || data.resourceId), {
    message: 'Cần cung cấp projectId hoặc resourceId để kiểm tra trạng thái Git',
  });

export type GitStatusInput = z.input<typeof gitStatusInputSchema>;
