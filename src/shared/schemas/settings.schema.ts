import { z } from 'zod';
import { APP_LANGUAGES, THEME_PREFERENCES } from '../types/domain';

export const themePreferenceSchema = z.enum(THEME_PREFERENCES);
export const appLanguageSchema = z.enum(APP_LANGUAGES);

export const updateSettingsSchema = z.object({
  theme: themePreferenceSchema.optional(),
  language: appLanguageSchema.optional(),
  globalShortcut: z.string().trim().max(80).optional(),
  globalShortcutEnabled: z.boolean().optional(),
});

export type UpdateSettingsInput = z.input<typeof updateSettingsSchema>;
