import { z } from 'zod';
import { THEME_PREFERENCES } from '../types/domain';

export const themePreferenceSchema = z.enum(THEME_PREFERENCES);

export const updateSettingsSchema = z.object({
  theme: themePreferenceSchema.optional(),
});

export type UpdateSettingsInput = z.input<typeof updateSettingsSchema>;
