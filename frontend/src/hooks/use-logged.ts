import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import api from '@/src/lib/api';
import { useAuth } from '@/src/context/AuthContext';

export interface LoggedMembershipRow {
  tmdb_id: number;
  media_type: 'film' | 'series';
  latest_rating: number;
}

export const LOGGED_MEMBERSHIP_KEY = ['logged', 'membership'] as const;

export function useLoggedMembership(): UseQueryResult<LoggedMembershipRow[]> {
  const { user } = useAuth();
  return useQuery({
    queryKey: LOGGED_MEMBERSHIP_KEY,
    queryFn: async (): Promise<LoggedMembershipRow[]> => {
      const res = await api.get<{ data: LoggedMembershipRow[] }>(
        '/ratings/me/logged',
      );
      return res.data.data;
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });
}

export function useLoggedStatus(
  tmdbId: number,
  mediaType: 'film' | 'series',
  fallback?: boolean,
): boolean {
  const { data, isSuccess } = useLoggedMembership();
  return useMemo<boolean>(() => {
    if (!isSuccess) return fallback ?? false;
    return (
      data?.some(
        (m) => m.tmdb_id === tmdbId && m.media_type === mediaType,
      ) ?? false
    );
  }, [data, isSuccess, tmdbId, mediaType, fallback]);
}

export function useLatestRating(tmdbId: number, mediaType: 'film' | 'series'): number | null {
  const { data } = useLoggedMembership();
  return useMemo<number | null>(
    () =>
      data?.find((m) => m.tmdb_id === tmdbId && m.media_type === mediaType)?.latest_rating ??
      null,
    [data, tmdbId, mediaType],
  );
}
