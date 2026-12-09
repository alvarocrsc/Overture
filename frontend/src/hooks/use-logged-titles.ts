import { useInfiniteQuery, type UseInfiniteQueryResult } from '@tanstack/react-query';
import api from '@/src/lib/api';
import type { MediaType } from '@/src/types/lists.types';
import type { LoggedTitle } from '@/src/types/library.types';

const PAGE_SIZE = 60;

interface BackendRatingRow {
  id: number;
  value: number;
  film_tmdb_id: number | null;
  film_title: string | null;
  film_poster: string | null;
  series_tmdb_id: number | null;
  series_title: string | null;
  series_poster: string | null;
  review_id: number | null;
  is_liked: number | boolean;
}

interface PaginatedResponse {
  data: BackendRatingRow[];
  total: number;
  page: number;
  limit: number;
}

function normalise(row: BackendRatingRow): LoggedTitle | null {
  const isFilm = row.film_tmdb_id != null;
  const tmdbId = isFilm ? row.film_tmdb_id : row.series_tmdb_id;
  const title = isFilm ? row.film_title : row.series_title;
  const posterPath = isFilm ? row.film_poster : row.series_poster;
  if (tmdbId == null || title == null) return null;
  return {
    ratingId: row.id,
    mediaType: isFilm ? 'film' : 'series',
    tmdbId,
    title,
    posterPath,
    ratingValue: Number(row.value),
    isLiked: Boolean(row.is_liked),
    reviewId: row.review_id,
  };
}

async function fetchLoggedTitlesPage(
  userId: number,
  mediaType: MediaType,
  page: number,
): Promise<PaginatedResponse> {
  const res = await api.get<PaginatedResponse>(`/ratings/user/${userId}`, {
    params: { type: mediaType, page, limit: PAGE_SIZE, distinct: 1, sort: 'release_desc' },
  });
  return res.data;
}

export interface LoggedTitlesData {
  items: LoggedTitle[];
  total: number;
}

export function useLoggedTitles(
  userId: number | undefined,
  mediaType: MediaType,
): UseInfiniteQueryResult<LoggedTitlesData> {
  return useInfiniteQuery({
    queryKey: ['ratings', 'logged-titles', userId, mediaType],
    queryFn: ({ pageParam }) =>
      fetchLoggedTitlesPage(userId as number, mediaType, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.page * lastPage.limit;
      return loaded < lastPage.total ? lastPage.page + 1 : undefined;
    },
    enabled: userId != null,
    staleTime: 60 * 1000,
    select: (data) => ({
      items: data.pages.flatMap((p) =>
        p.data.map(normalise).filter((t): t is LoggedTitle => t !== null),
      ),
      total: data.pages[0]?.total ?? 0,
    }),
  });
}
