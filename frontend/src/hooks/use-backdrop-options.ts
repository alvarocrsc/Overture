import {
  skipToken,
  useInfiniteQuery,
  useQuery,
  type UseInfiniteQueryResult,
  type UseQueryResult,
} from '@tanstack/react-query';

import api from '@/src/lib/api';
import type { MediaType } from '@/src/types/lists.types';
import type { BackdropOption, BannerBackdrop } from '@/src/types/profile.types';

const PAGE_SIZE = 20;

const TITLE_BACKDROPS_STALE_MS = 24 * 60 * 60 * 1000;

interface TitleBackdropsResponse {
  data: BannerBackdrop[];
}

interface BackdropOptionsPage {
  data: BackdropOption[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

export interface BackdropOptionsData {
  items: BackdropOption[];
}

async function fetchPage(
  searchQuery: string,
  page: number,
): Promise<BackdropOptionsPage> {
  const res = await api.get<BackdropOptionsPage>('/users/me/backdrop-options', {
    params: {
      page,
      limit: PAGE_SIZE,
      ...(searchQuery.length > 0 ? { q: searchQuery } : {}),
    },
  });
  return res.data;
}

export function useBackdropOptions(
  searchQuery: string,
): UseInfiniteQueryResult<BackdropOptionsData> {
  return useInfiniteQuery({
    queryKey: ['backdrop-options', searchQuery],
    queryFn: ({ pageParam }) => fetchPage(searchQuery, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.page + 1 : undefined,
    staleTime: 60 * 1000,
    select: (data) => ({ items: data.pages.flatMap((p) => p.data) }),
  });
}

export async function fetchTitleBackdrops(
  mediaType: MediaType,
  tmdbId: number,
): Promise<BannerBackdrop[]> {
  const res = await api.get<TitleBackdropsResponse>(
    `/users/me/backdrop-options/${mediaType}/${tmdbId}/backdrops`,
  );
  return res.data.data;
}

export function useTitleBackdrops(
  mediaType: MediaType | null,
  tmdbId: number | null,
): UseQueryResult<BannerBackdrop[]> {
  return useQuery({
    queryKey: ['title-backdrops', mediaType, tmdbId],
    queryFn:
      mediaType !== null && tmdbId !== null
        ? (): Promise<BannerBackdrop[]> => fetchTitleBackdrops(mediaType, tmdbId)
        : skipToken,
    staleTime: TITLE_BACKDROPS_STALE_MS,
  });
}
