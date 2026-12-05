import type { QueryClient } from '@tanstack/react-query';

import { invalidateInBackground } from '@/src/lib/query-invalidation';
import type { MediaType } from '@/src/types/lists.types';

/** The title whose logged state changed. */
export interface LogCacheTarget {
  mediaType: MediaType;
  tmdbId: number;
}

/**
 * Invalidates every cached surface that reflects what a user has logged, so a
 * new log or a deletion is visible app-wide without a manual refresh.
 *
 * Kept in one place because writing and deleting must refresh the same set —
 * two hand-maintained lists would drift, leaving stale counts behind after a
 * delete. Keys are matched by prefix, so `['watchlist']` also covers
 * `['watchlist', 'membership']`.
 */
export function invalidateLogCaches(
  queryClient: QueryClient,
  target: LogCacheTarget,
): void {
  invalidateInBackground(queryClient, [
    [target.mediaType === 'film' ? 'film' : 'series', target.tmdbId],
    ['watchlist'],
    ['logged', 'membership'],
    ['stats'],
    ['recent-activity'],
    ['ratings'],
    ['rating-distribution'],
    ['profile'],
    ['friends-activity'],
    ['divides'],
  ]);
}
