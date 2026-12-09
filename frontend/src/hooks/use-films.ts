import { useInfiniteQuery } from '@tanstack/react-query';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import api from '@/src/lib/api';

export interface FilmResult {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_date?: string | null;
  director?: string | null;
}

interface PaginatedFilmsResult {
  data: FilmResult[];
  page: number;
  total_pages: number;
}

type FilmPagesResult = UseInfiniteQueryResult<InfiniteData<PaginatedFilmsResult>>;

async function fetchTrendingFilms(page: number): Promise<PaginatedFilmsResult> {
  const res = await api.get<PaginatedFilmsResult>('/films/trending', { params: { page } });
  return res.data;
}

async function fetchSearchFilms(query: string, page: number): Promise<PaginatedFilmsResult> {
  const res = await api.get<PaginatedFilmsResult>('/films/search', {
    params: { q: query, page },
  });
  return res.data;
}

export function useTrendingFilms(): FilmPagesResult {
  return useInfiniteQuery({
    queryKey: ['films', 'trending'],
    queryFn: ({ pageParam }) => fetchTrendingFilms(pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.total_pages ? lastPage.page + 1 : undefined,
  });
}

async function fetchTopRatedFilms(page: number): Promise<PaginatedFilmsResult> {
  const res = await api.get<PaginatedFilmsResult>('/films/top-rated', { params: { page } });
  return res.data;
}

const TOP_RATED_STALE_MS = 24 * 60 * 60 * 1000;

export function useTopRatedFilms(enabled = true): FilmPagesResult {
  return useInfiniteQuery({
    queryKey: ['films', 'top-rated'],
    queryFn: ({ pageParam }) => fetchTopRatedFilms(pageParam),
    enabled,
    staleTime: TOP_RATED_STALE_MS,
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.total_pages ? lastPage.page + 1 : undefined,
  });
}

export function useSearchFilms(query: string): FilmPagesResult {
  return useInfiniteQuery({
    queryKey: ['films', 'search', query],
    queryFn: ({ pageParam }) => fetchSearchFilms(query, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.total_pages ? lastPage.page + 1 : undefined,
    enabled: query.trim().length > 0,
  });
}
