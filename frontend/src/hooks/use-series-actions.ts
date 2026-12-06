import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import api from '@/src/lib/api';
import {
  invalidateInBackground,
  TITLE_ACTIVITY_QUERY_KEYS,
  TITLE_DISPLAY_QUERY_KEYS,
} from '@/src/lib/query-invalidation';
import { seriesKeys } from './use-series-detail';
import type { SeriesDisplayPrefs } from '@/src/types/series.types';

interface LogSeriesInput {
  /** Rating value in 0.5 increments, 0.5–5. */
  value: number;
  watched_on?: string;
  is_rewatch?: boolean;
  review?: {
    body: string;
    contains_spoilers?: boolean;
    liked_title?: boolean;
  };
}

interface UpdateDisplayPrefsInput {
  custom_poster_path?: string | null;
  custom_backdrop_path?: string | null;
}

/**
 * Bundle of mutations for interacting with a single series. Mirrors
 * useFilmActions but uses the series tmdb_id when creating ratings/watchlist
 * entries.
 */
interface SeriesActions {
  logSeries: UseMutationResult<void, Error, LogSeriesInput>;
  removeLog: UseMutationResult<void, Error, number>;
  likeSeries: UseMutationResult<void, Error, void>;
  unlikeSeries: UseMutationResult<void, Error, void>;
  updateDisplayPrefs: UseMutationResult<SeriesDisplayPrefs, Error, UpdateDisplayPrefsInput>;
}

export function useSeriesActions(tmdbId: number): SeriesActions {
  const qc = useQueryClient();

  const invalidateAll = (): void => {
    invalidateInBackground(qc, [['series', tmdbId], ...TITLE_ACTIVITY_QUERY_KEYS]);
  };

  const logSeries = useMutation({
    mutationFn: async (input: LogSeriesInput): Promise<void> => {
      await api.post('/ratings', { series_id: tmdbId, ...input });
    },
    onSuccess: invalidateAll,
  });

  const removeLog = useMutation({
    mutationFn: async (ratingId: number): Promise<void> => {
      await api.delete(`/ratings/${ratingId}`);
    },
    onSuccess: invalidateAll,
  });

  const likeSeries = useMutation({
    mutationFn: async (): Promise<void> => {
      await api.post(`/series/${tmdbId}/like`);
    },
    onSuccess: invalidateAll,
  });

  const unlikeSeries = useMutation({
    mutationFn: async (): Promise<void> => {
      await api.delete(`/series/${tmdbId}/like`);
    },
    onSuccess: invalidateAll,
  });

  const updateDisplayPrefs = useMutation({
    mutationFn: async (
      input: UpdateDisplayPrefsInput,
    ): Promise<SeriesDisplayPrefs> => {
      const res = await api.put<{ data: SeriesDisplayPrefs }>(
        `/series/${tmdbId}/display-prefs`,
        input,
      );
      return res.data.data;
    },
    onSuccess: () => {
      invalidateInBackground(qc, [
        seriesKeys.detail(tmdbId),
        seriesKeys.displayPrefs(tmdbId),
        ['series'],
        ...TITLE_DISPLAY_QUERY_KEYS,
      ]);
    },
  });

  return {
    logSeries,
    removeLog,
    likeSeries,
    unlikeSeries,
    updateDisplayPrefs,
  };
}
