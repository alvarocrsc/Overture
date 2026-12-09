import { z } from 'zod';
import { canonicalRatingValue } from './rating-value.validators';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'watched_on must be a valid date in YYYY-MM-DD format');

const backdropPath = z
  .string()
  .regex(/^\/[\w\-./]+\.(jpg|jpeg|png|webp)$/i, 'Invalid TMDB image path');

const reviewInput = z.object({
  body: z.string().min(1).max(5000),
  contains_spoilers: z.boolean().optional().default(false),
  backdrop_paths: z.array(backdropPath).max(10).optional().default([]),
});

export const createEpisodeRatingSchema = z.object({
  tmdb_series_id: z.number().int().positive(),
  season_number: z.number().int().nonnegative(),
  episode_number: z.number().int().positive(),
  value: canonicalRatingValue.nullable(),
  watched_on: isoDate.nullable().optional(),
  is_rewatch: z.boolean().optional().default(false),
  review: reviewInput.nullable().optional(),
});

export const updateEpisodeRatingSchema = z.object({
  value: canonicalRatingValue.nullable().optional(),
  watched_on: isoDate.nullable().optional(),
  is_rewatch: z.boolean().optional(),
  review: reviewInput.nullable().optional(),
});

export type CreateEpisodeRatingInput = z.infer<typeof createEpisodeRatingSchema>;
export type UpdateEpisodeRatingInput = z.infer<typeof updateEpisodeRatingSchema>;
