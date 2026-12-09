import { z } from 'zod';
import { canonicalRatingValue } from './rating-value.validators';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'watched_on must be a valid date in YYYY-MM-DD format');

const backdropPath = z
  .string()
  .regex(/^\/[\w\-./]+\.(jpg|jpeg|png|webp)$/i, 'Invalid TMDB backdrop path');

const reviewInput = z.object({
  body: z.string().min(1).max(10000),
  contains_spoilers: z.boolean().optional().default(false),
  liked_title: z.boolean().optional().default(false),
  backdrop_paths: z.array(backdropPath).max(10).optional().default([]),
});

const updateReviewInput = z.object({
  body: z.string().min(1).max(10000),
  contains_spoilers: z.boolean().optional(),
  liked_title: z.boolean().optional(),
});

export const createRatingSchema = z
  .object({
    film_id: z.number().int().positive().optional(),
    series_id: z.number().int().positive().optional(),
    tmdb_id: z.number().int().positive().optional(),
    media_type: z.enum(['film', 'series']).optional(),
    value: canonicalRatingValue,
    watched_on: isoDate.optional(),
    is_rewatch: z.boolean().optional().default(false),
    review: reviewInput.optional(),
  })
  .transform((data) => {
    if (data.tmdb_id !== undefined && data.media_type !== undefined) {
      return {
        ...data,
        film_id: data.media_type === 'film' ? data.tmdb_id : data.film_id,
        series_id: data.media_type === 'series' ? data.tmdb_id : data.series_id,
      };
    }
    return data;
  });

export const updateRatingSchema = z.object({
  value: canonicalRatingValue.optional(),
  watched_on: isoDate.optional(),
  is_rewatch: z.boolean().optional(),
  review: updateReviewInput.optional(),
});

export type CreateRatingInput = z.infer<typeof createRatingSchema>;
export type UpdateRatingInput = z.infer<typeof updateRatingSchema>;
