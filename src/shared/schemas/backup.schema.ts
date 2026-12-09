import { z } from 'zod';

export const backupExportSchema = z
  .object({
    destinationPath: z.string().trim().min(1).max(2000).optional(),
  })
  .optional()
  .default({});

export const backupImportSchema = z
  .object({
    sourcePath: z.string().trim().min(1).max(2000).optional(),
  })
  .optional()
  .default({});

export type BackupExportInput = z.input<typeof backupExportSchema>;
export type BackupImportInput = z.input<typeof backupImportSchema>;
