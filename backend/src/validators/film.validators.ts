import { z } from 'zod';

// TMDB serves list pages 1 to 500 and rejects any page past that.
export const tmdbListPageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
});
