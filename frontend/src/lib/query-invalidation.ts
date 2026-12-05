import type { QueryClient, QueryKey } from '@tanstack/react-query';

export const TITLE_ACTIVITY_QUERY_KEYS: readonly QueryKey[] = [
  ['films'],
  ['series'],
  ['trending'],
  ['watchlist'],
  ['logged', 'membership'],
  ['profile'],
  ['user-favorites'],
  ['ratings'],
  ['stats'],
  ['rating-distribution'],
  ['search'],
  ['friends-activity'],
  ['divides'],
  ['recent-activity'],
];

export const TITLE_DISPLAY_QUERY_KEYS: readonly QueryKey[] = [
  ['trending'],
  ['watchlist'],
  ['profile'],
  ['user-favorites'],
  ['ratings'],
  ['search'],
  ['friends-activity'],
  ['divides'],
  ['recent-activity'],
];

export function invalidateInBackground(
  queryClient: QueryClient,
  queryKeys: readonly QueryKey[],
): void {
  for (const queryKey of queryKeys) {
    void queryClient.invalidateQueries({ queryKey });
  }
}
