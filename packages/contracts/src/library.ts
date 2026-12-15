import { z } from 'zod';
import { gameSummarySchema, namedSchema, slugSchema } from './catalog.ts';
import { playStatusSchema } from './enums.ts';

const DAY_MS = 86_400_000;

/** Con un día de margen: en otras zonas horarias ya puede ser mañana. */
const playDateSchema = z.iso
  .date()
  .refine((date) => new Date(date).getTime() <= Date.now() + DAY_MS, 'La fecha no puede ser futura');

const entryFields = z.object({
  status: playStatusSchema,
  startedAt: playDateSchema.nullable(),
  lastPlayedAt: playDateSchema.nullable(),
  rating: z.number().int().min(1).max(10).nullable(),
  comment: z.string().trim().max(1000).nullable(),
  isFavorite: z.boolean(),
});

export const libraryCreateSchema = entryFields.partial().required({ status: true }).extend({ game: slugSchema });
export type LibraryCreate = z.infer<typeof libraryCreateSchema>;

export const libraryUpdateSchema = entryFields
  .partial()
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), 'No hay nada para cambiar');
export type LibraryUpdate = z.infer<typeof libraryUpdateSchema>;

export const libraryEntrySchema = z.object({
  game: gameSummarySchema,
  status: playStatusSchema,
  startedAt: z.iso.date().nullable(),
  lastPlayedAt: z.iso.date().nullable(),
  rating: z.number().int().nullable(),
  comment: z.string().nullable(),
  isFavorite: z.boolean(),
  updatedAt: z.iso.datetime(),
});
export type LibraryEntry = z.infer<typeof libraryEntrySchema>;

export const librarySearchSchema = z.object({
  status: playStatusSchema.optional(),
  favorite: z.stringbool().optional(),
  sort: z.enum(['recent', 'rating', 'name']).default('recent'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});
export type LibrarySearch = z.infer<typeof librarySearchSchema>;

export const libraryPageSchema = z.object({
  items: z.array(libraryEntrySchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
export type LibraryPage = z.infer<typeof libraryPageSchema>;

export const ACTIVITY_TYPES = ['GAME_ADDED', 'STATUS_CHANGED', 'RATED', 'FAVORITED', 'GAME_REMOVED'] as const;

export const activitySearchSchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(20) });

export const activityEventSchema = z.object({
  type: z.enum(ACTIVITY_TYPES),
  game: namedSchema.nullable(),
  /** Solo en GAME_ADDED y STATUS_CHANGED. */
  status: playStatusSchema.optional(),
  /** Solo en RATED. */
  rating: z.number().int().optional(),
  createdAt: z.iso.datetime(),
});
export type ActivityEvent = z.infer<typeof activityEventSchema>;

export const activityListSchema = z.object({ items: z.array(activityEventSchema) });
