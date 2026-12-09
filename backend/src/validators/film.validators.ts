import { z } from 'zod';

const TMDB_MAX_LIST_PAGE = 500;

export const tmdbListPageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(TMDB_MAX_LIST_PAGE).default(1),
});
