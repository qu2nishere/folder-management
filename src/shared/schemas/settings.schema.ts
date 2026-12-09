import { z } from 'zod';
import { THEME_PREFERENCES } from '../types/domain';

export const themePreferenceSchema = z.enum(THEME_PREFERENCES);

export const updateSettingsSchema = z.object({
  theme: themePreferenceSchema.optional(),
  globalShortcut: z.string().trim().max(80).optional(),
  globalShortcutEnabled: z.boolean().optional(),
});

export type UpdateSettingsInput = z.input<typeof updateSettingsSchema>;
