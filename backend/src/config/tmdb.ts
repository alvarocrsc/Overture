import { createRateLimiter } from '../utils/rate-limiter';
import { fetchUpstreamJson } from '../utils/upstream-fetch';
import { requireEnv } from './env';

export const TMDB_BASE_URL = requireEnv('TMDB_BASE_URL');
export const TMDB_API_KEY = requireEnv('TMDB_API_KEY');

const TMDB_TIMEOUT_MS = 10_000;

const TMDB_PER_IP_LIMIT_PER_SECOND = 40;
const TMDB_BURST = 10;
const TMDB_REQUESTS_PER_SECOND = TMDB_PER_IP_LIMIT_PER_SECOND - TMDB_BURST;

const waitForGlobalTmdbSlot = createRateLimiter(TMDB_REQUESTS_PER_SECOND, TMDB_BURST);

export async function tmdbFetch<T>(
  path: string,
  params: Record<string, string> = {},
): Promise<T> {
  const url = new URL(`${TMDB_BASE_URL}${path}`);
  url.searchParams.set('api_key', TMDB_API_KEY);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  await waitForGlobalTmdbSlot();
  const body = await fetchUpstreamJson(
    { service: 'TMDB', url, label: path, timeoutMs: TMDB_TIMEOUT_MS },
    'Not found on TMDB.',
  );
  return body as T;
}
