import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';

import api from '@/src/lib/api';
import { invalidateLogCaches, type LogCacheTarget } from '@/src/lib/log-cache';
import type { LogEntryDetail, LogEntrySource } from '@/src/types/review.types';

interface SingleResponse<T> {
  data: T;
}

export const logEntryKeys = {
  entry: (source: LogEntrySource, id: number) =>
    ['log-entry', source, id] as const,
  comments: (reviewId: number) => ['review-comments', reviewId] as const,
};

export function useLogEntry(
  id: number | null,
  source: LogEntrySource,
): UseQueryResult<LogEntryDetail> {
  return useQuery({
    queryKey: logEntryKeys.entry(source, id ?? -1),
    enabled: id != null,
    queryFn: async (): Promise<LogEntryDetail> => {
      const path =
        source === 'rating' ? `/reviews/by-rating/${id}` : `/reviews/${id}`;
      const res = await api.get<SingleResponse<LogEntryDetail>>(path);
      return res.data.data;
    },
  });
}

export interface DeleteLogEntryVars extends LogCacheTarget {
  ratingId: number;
}

export function useDeleteLogEntry(): UseMutationResult<
  void,
  Error,
  DeleteLogEntryVars
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ ratingId }: DeleteLogEntryVars): Promise<void> => {
      await api.delete(`/ratings/${ratingId}`);
    },
    onSuccess: (_result, { mediaType, tmdbId }) => {
      invalidateLogCaches(queryClient, { mediaType, tmdbId });
    },
  });
}
