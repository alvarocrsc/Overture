import type { QueryClient } from '@tanstack/react-query';

import { invalidateInBackground } from '@/src/lib/query-invalidation';
import type { MediaType } from '@/src/types/lists.types';

export interface LogCacheTarget {
  mediaType: MediaType;
  tmdbId: number;
}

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
