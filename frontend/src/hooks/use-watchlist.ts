import { useCallback, useMemo } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import api from '@/src/lib/api';
import { invalidateInBackground } from '@/src/lib/query-invalidation';
import { useAuth } from '@/src/context/AuthContext';

export interface WatchlistMembershipRow {
  id: number;
  tmdb_id: number;
  media_type: 'film' | 'series';
}

export const WATCHLIST_MEMBERSHIP_KEY = ['watchlist', 'membership'] as const;

export interface WatchlistItemRow {
  id: number;
  priority: number;
  added_at: string;
  film_tmdb_id: number | null;
  film_title: string | null;
  film_poster: string | null;
  film_backdrop: string | null;
  film_overview: string | null;
  film_release_date: string | null;
  film_release_year: number | null;
  film_director: string | null;
  film_runtime_min: number | null;
  series_tmdb_id: number | null;
  series_title: string | null;
  series_poster: string | null;
  series_backdrop: string | null;
  series_overview: string | null;
  series_first_air_date: string | null;
  series_first_air_year: number | null;
  series_creator: string | null;
  series_number_of_seasons: number | null;
}

interface WatchlistPageResponse {
  data: WatchlistItemRow[];
  total: number;
  page: number;
  limit: number;
}

export const WATCHLIST_ITEMS_KEY = ['watchlist', 'items'] as const;

const WATCHLIST_PAGE_SIZE = 100;

async function fetchWatchlistPage(page: number): Promise<WatchlistPageResponse> {
  const res = await api.get<WatchlistPageResponse>('/watchlist', {
    params: { page, limit: WATCHLIST_PAGE_SIZE },
  });
  return res.data;
}

async function fetchAllWatchlistItems(): Promise<WatchlistItemRow[]> {
  const first = await fetchWatchlistPage(1);
  const pageCount = Math.ceil(first.total / first.limit);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) => fetchWatchlistPage(i + 2)),
  );
  return [first, ...rest].flatMap((page) => page.data);
}

export function useWatchlistItems(): UseQueryResult<WatchlistItemRow[]> {
  const { user } = useAuth();
  return useQuery({
    queryKey: WATCHLIST_ITEMS_KEY,
    queryFn: fetchAllWatchlistItems,
    enabled: !!user,
    staleTime: 60 * 1000,
  });
}

export function useWatchlistMembership(): UseQueryResult<WatchlistMembershipRow[]> {
  const { user } = useAuth();
  return useQuery({
    queryKey: WATCHLIST_MEMBERSHIP_KEY,
    queryFn: async (): Promise<WatchlistMembershipRow[]> => {
      const res = await api.get<{ data: WatchlistMembershipRow[] }>(
        '/watchlist/membership',
      );
      return res.data.data;
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });
}

interface Fallback {
  inWatchlist: boolean;
  watchlistId: number | null;
}

interface ToggleResult {
  inWatchlist: boolean;
  watchlistId: number | null;
  toggle: () => void;
  isPending: boolean;
}

export function useWatchlistToggle(
  tmdbId: number,
  mediaType: 'film' | 'series',
  fallback?: Fallback,
): ToggleResult {
  const qc = useQueryClient();
  const { data: membership, isSuccess } = useWatchlistMembership();

  const match = useMemo(() => {
    if (!membership) return null;
    return (
      membership.find(
        (m) => m.tmdb_id === tmdbId && m.media_type === mediaType,
      ) ?? null
    );
  }, [membership, tmdbId, mediaType]);

  const inWatchlist = isSuccess
    ? match !== null
    : (fallback?.inWatchlist ?? false);
  const watchlistId = isSuccess
    ? (match?.id ?? null)
    : (fallback?.watchlistId ?? null);

  const invalidateAffected = useCallback((): void => {
    invalidateInBackground(qc, [
      WATCHLIST_MEMBERSHIP_KEY,
      ['watchlist'],
      mediaType === 'film' ? ['film', tmdbId] : ['series', tmdbId],
    ]);
  }, [qc, tmdbId, mediaType]);

  const optimisticAdd = useCallback((): WatchlistMembershipRow[] => {
    const current = qc.getQueryData<WatchlistMembershipRow[]>(
      WATCHLIST_MEMBERSHIP_KEY,
    );
    const next: WatchlistMembershipRow[] = [
      ...(current ?? []),
      { id: -tmdbId, tmdb_id: tmdbId, media_type: mediaType },
    ];
    qc.setQueryData(WATCHLIST_MEMBERSHIP_KEY, next);
    return current ?? [];
  }, [qc, tmdbId, mediaType]);

  const optimisticRemove = useCallback((): WatchlistMembershipRow[] => {
    const current = qc.getQueryData<WatchlistMembershipRow[]>(
      WATCHLIST_MEMBERSHIP_KEY,
    );
    const next = (current ?? []).filter(
      (m) => !(m.tmdb_id === tmdbId && m.media_type === mediaType),
    );
    qc.setQueryData(WATCHLIST_MEMBERSHIP_KEY, next);
    return current ?? [];
  }, [qc, tmdbId, mediaType]);

  const addMutation = useMutation({
    mutationFn: async (): Promise<void> => {
      const payload =
        mediaType === 'film' ? { film_id: tmdbId } : { series_id: tmdbId };
      await api.post('/watchlist', payload);
    },
    onMutate: optimisticAdd,
    onError: (_err, _vars, snapshot) => {
      if (snapshot) qc.setQueryData(WATCHLIST_MEMBERSHIP_KEY, snapshot);
    },
    onSettled: invalidateAffected,
  });

  const removeMutation = useMutation({
    mutationFn: async (rowId: number): Promise<void> => {
      await api.delete(`/watchlist/${rowId}`);
    },
    onMutate: optimisticRemove,
    onError: (_err, _vars, snapshot) => {
      if (snapshot) qc.setQueryData(WATCHLIST_MEMBERSHIP_KEY, snapshot);
    },
    onSettled: invalidateAffected,
  });

  const toggle = useCallback((): void => {
    if (addMutation.isPending || removeMutation.isPending) return;
    if (inWatchlist && watchlistId != null) {
      removeMutation.mutate(watchlistId);
    } else if (!inWatchlist) {
      addMutation.mutate();
    }
  }, [addMutation, removeMutation, inWatchlist, watchlistId]);

  return {
    inWatchlist,
    watchlistId,
    toggle,
    isPending: addMutation.isPending || removeMutation.isPending,
  };
}
