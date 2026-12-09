import { z } from 'zod';
import { isValidIsoDate } from './project.schema';

export const dashboardSummaryInputSchema = z
  .object({
    localToday: z
      .string()
      .refine((v) => isValidIsoDate(v), {
        message: 'localToday phải có định dạng YYYY-MM-DD',
      })
      .optional(),
    upcomingDays: z.number().int().min(1).max(90).optional().default(14),
  })
  .optional()
  .default({ upcomingDays: 14 });

export type DashboardSummaryInput = z.input<typeof dashboardSummaryInputSchema>;
