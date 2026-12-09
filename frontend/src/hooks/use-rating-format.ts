import { useAuth } from '@/src/context/AuthContext';
import type { MediaType } from '@/src/types/lists.types';
import type { RatingFormat } from '@/src/types/profile.types';

const DEFAULT_FILM_FORMAT: RatingFormat = 'stars';
const DEFAULT_SERIES_FORMAT: RatingFormat = 'numeric';

export function useRatingFormat(mediaType: MediaType): RatingFormat {
  const { user } = useAuth();

  if (mediaType === 'film') {
    return user?.film_rating_format ?? DEFAULT_FILM_FORMAT;
  }
  return user?.series_rating_format ?? DEFAULT_SERIES_FORMAT;
}
