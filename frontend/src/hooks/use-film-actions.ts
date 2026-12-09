import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import api from '@/src/lib/api';
import {
  invalidateInBackground,
  TITLE_ACTIVITY_QUERY_KEYS,
  TITLE_DISPLAY_QUERY_KEYS,
} from '@/src/lib/query-invalidation';
import { filmKeys } from './use-film-detail';
import type { FilmDisplayPrefs } from '@/src/types/film.types';

interface LogFilmInput {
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

interface FilmActions {
  logFilm: UseMutationResult<void, Error, LogFilmInput>;
  removeLog: UseMutationResult<void, Error, number>;
  likeFilm: UseMutationResult<void, Error, void>;
  unlikeFilm: UseMutationResult<void, Error, void>;
  updateDisplayPrefs: UseMutationResult<FilmDisplayPrefs, Error, UpdateDisplayPrefsInput>;
}

export function useFilmActions(tmdbId: number): FilmActions {
  const qc = useQueryClient();

  const invalidateAll = (): void => {
    invalidateInBackground(qc, [['film', tmdbId], ...TITLE_ACTIVITY_QUERY_KEYS]);
  };

  const logFilm = useMutation({
    mutationFn: async (input: LogFilmInput): Promise<void> => {
      await api.post('/ratings', { film_id: tmdbId, ...input });
    },
    onSuccess: invalidateAll,
  });

  const removeLog = useMutation({
    mutationFn: async (ratingId: number): Promise<void> => {
      await api.delete(`/ratings/${ratingId}`);
    },
    onSuccess: invalidateAll,
  });

  const likeFilm = useMutation({
    mutationFn: async (): Promise<void> => {
      await api.post(`/films/${tmdbId}/like`);
    },
    onSuccess: invalidateAll,
  });

  const unlikeFilm = useMutation({
    mutationFn: async (): Promise<void> => {
      await api.delete(`/films/${tmdbId}/like`);
    },
    onSuccess: invalidateAll,
  });

  const updateDisplayPrefs = useMutation({
    mutationFn: async (input: UpdateDisplayPrefsInput): Promise<FilmDisplayPrefs> => {
      const res = await api.put<{ data: FilmDisplayPrefs }>(
        `/films/${tmdbId}/display-prefs`,
        input,
      );
      return res.data.data;
    },
    onSuccess: () => {
      invalidateInBackground(qc, [
        filmKeys.detail(tmdbId),
        filmKeys.displayPrefs(tmdbId),
        ['films'],
        ...TITLE_DISPLAY_QUERY_KEYS,
      ]);
    },
  });

  return {
    logFilm,
    removeLog,
    likeFilm,
    unlikeFilm,
    updateDisplayPrefs,
  };
}
