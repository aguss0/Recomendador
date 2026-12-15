import { z } from 'zod';
import { featureCategorySchema } from './enums.ts';

export const slugSchema = z.string().regex(/^[a-z0-9]+(-+[a-z0-9]+)*-*$/).max(200);

export const featureSchema = z.object({
  slug: z.string(),
  name: z.string(),
  category: featureCategorySchema,
});
export type Feature = z.infer<typeof featureSchema>;

export const namedSchema = z.object({ slug: z.string(), name: z.string() });

export const gameSummarySchema = z.object({
  slug: z.string(),
  name: z.string(),
  coverUrl: z.string().nullable(),
  releaseDate: z.iso.date().nullable(),
  rating: z.number().nullable(),
  genres: z.array(z.string()),
});
export type GameSummary = z.infer<typeof gameSummarySchema>;

export const gameDetailSchema = gameSummarySchema.omit({ genres: true }).extend({
  summary: z.string().nullable(),
  ratingCount: z.number().int(),
  developers: z.array(namedSchema),
  publishers: z.array(namedSchema),
  platforms: z.array(namedSchema),
  features: z.array(featureSchema),
});
export type GameDetail = z.infer<typeof gameDetailSchema>;

export const gameSearchSchema = z
  .object({
    q: z.string().trim().min(1).max(100).optional(),
    /** Slug de cualquier feature: género, mecánica, temática, etc. */
    feature: slugSchema.optional(),
    platform: slugSchema.optional(),
    releasedFrom: z.iso.date().optional(),
    releasedTo: z.iso.date().optional(),
    sort: z.enum(['popular', 'newest', 'name']).default('popular'),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    pageSize: z.coerce.number().int().min(1).max(60).default(24),
  })
  .refine((v) => !v.releasedFrom || !v.releasedTo || v.releasedFrom <= v.releasedTo, {
    message: 'releasedFrom no puede ser posterior a releasedTo',
    path: ['releasedFrom'],
  });
export type GameSearch = z.infer<typeof gameSearchSchema>;

export const gamePageSchema = z.object({
  items: z.array(gameSummarySchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
export type GamePage = z.infer<typeof gamePageSchema>;

export const filtersSchema = z.object({
  features: z.array(featureSchema),
  platforms: z.array(namedSchema),
});
export type Filters = z.infer<typeof filtersSchema>;
