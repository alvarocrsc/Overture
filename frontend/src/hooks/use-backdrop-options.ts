import {
  useInfiniteQuery,
  type UseInfiniteQueryResult,
} from '@tanstack/react-query';

import api from '@/src/lib/api';
import type { BackdropOption } from '@/src/types/profile.types';

const PAGE_SIZE = 20;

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
