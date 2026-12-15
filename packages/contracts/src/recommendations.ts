import { z } from 'zod';
import { featureSchema, gameSummarySchema, namedSchema, slugSchema } from './catalog.ts';

/** Recomendaciones a partir de unos pocos juegos, sin cuenta. Es la base del onboarding. */
export const previewRequestSchema = z.object({
  games: z.array(slugSchema).min(1).max(10),
  platforms: z.array(slugSchema).max(50).default([]),
  limit: z.number().int().min(1).max(30).default(10),
});
export type PreviewRequest = z.infer<typeof previewRequestSchema>;

export const recommendationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).default(12),
});

export const recommendationSchema = z.object({
  game: gameSummarySchema,
  score: z.number().min(0).max(1),
  sharedFeatures: z.array(featureSchema),
  because: z.array(namedSchema.extend({ coverUrl: z.string().nullable() })),
});
export type Recommendation = z.infer<typeof recommendationSchema>;

export const recommendationListSchema = z.object({
  items: z.array(recommendationSchema),
  /** Los rasgos que más pesan en el perfil, para armar categorías sugeridas. */
  tastes: z.array(featureSchema),
});
export type RecommendationList = z.infer<typeof recommendationListSchema>;

export const FEEDBACK_TYPES = ['NOT_INTERESTED', 'ALREADY_PLAYED'] as const;
export const feedbackSchema = z.object({ type: z.enum(FEEDBACK_TYPES) });
export type FeedbackType = z.infer<typeof feedbackSchema>['type'];
