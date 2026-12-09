import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import api from '@/src/lib/api';

export interface TrendingFilmRaw {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  release_date: string | null;
  tmdb_rating: number | null;
  director?: string | null;
}

interface PaginatedTrendingResponse {
  data: TrendingFilmRaw[];
  page: number;
  total_pages: number;
}

export function useTrending(type: 'films' | 'series' = 'films'): UseQueryResult<TrendingFilmRaw[]> {
  return useQuery({
    queryKey: ['trending', type],
    queryFn: async (): Promise<TrendingFilmRaw[]> => {
      const endpoint = type === 'films' ? '/films/trending' : '/series/trending';
      const res = await api.get<PaginatedTrendingResponse>(endpoint);
      return res.data.data;
    },
    staleTime: 10 * 60 * 1000,
  });
}
