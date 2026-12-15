import { z } from 'zod';
import { featureSchema, namedSchema, slugSchema } from './catalog.ts';

export const preferencesUpdateSchema = z.object({
  /** Plataformas que tiene. Vacío: se recomienda para cualquiera. */
  platforms: z.array(slugSchema).max(50),
  /** Géneros, mecánicas o temáticas que dice que le gustan. */
  features: z.array(slugSchema).max(50),
});
export type PreferencesUpdate = z.infer<typeof preferencesUpdateSchema>;

export const preferencesSchema = z.object({
  platforms: z.array(namedSchema),
  features: z.array(featureSchema),
});
export type Preferences = z.infer<typeof preferencesSchema>;
