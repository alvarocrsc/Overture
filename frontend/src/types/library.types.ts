import type { MediaType } from '@/src/types/lists.types';

export interface LoggedTitle {
  ratingId: number;
  mediaType: MediaType;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  ratingValue: number;
  isLiked: boolean;
  reviewId: number | null;
}
