import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import api from '@/src/lib/api';
import type { MediaType } from '@/src/types/lists.types';

const TRAILER_PREFETCH_DISTANCE = 1;

interface TrailerResponse {
  data: {
    key: string;
    site: string;
    name: string;
  } | null;
}

export function useTitleTrailer(
  mediaType: MediaType,
  tmdbId: number | undefined,
  enabled: boolean = true,
): UseQueryResult<string | null> {
  return useQuery({
    queryKey: ['trailer', mediaType, tmdbId],
    queryFn: async (): Promise<string | null> => {
      const path =
        mediaType === 'film'
          ? `/films/${tmdbId}/trailer`
          : `/series/${tmdbId}/trailer`;
      const res = await api.get<TrailerResponse>(path);
      return res.data.data?.key ?? null;
    },
    enabled: enabled && tmdbId != null,
    staleTime: Infinity,
  });
}

export function shouldFetchTrailer(index: number, activeIndex: number): boolean {
  return activeIndex >= 0 && Math.abs(index - activeIndex) <= TRAILER_PREFETCH_DISTANCE;
}
