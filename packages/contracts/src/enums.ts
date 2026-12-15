import { z } from 'zod';

export const FEATURE_CATEGORIES = ['GENRE', 'MECHANIC', 'THEME', 'MODE', 'VISUAL_STYLE', 'PERSPECTIVE'] as const;
export const featureCategorySchema = z.enum(FEATURE_CATEGORIES);
export type FeatureCategory = z.infer<typeof featureCategorySchema>;

export const PLAY_STATUSES = ['PLAYING', 'FINISHED', 'PAUSED', 'ABANDONED'] as const;
export const playStatusSchema = z.enum(PLAY_STATUSES);
export type PlayStatus = z.infer<typeof playStatusSchema>;
