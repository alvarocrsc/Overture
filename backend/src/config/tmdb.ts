import { fetchUpstreamJson } from '../utils/upstream-fetch';
import { requireEnv } from './env';

export const TMDB_BASE_URL = requireEnv('TMDB_BASE_URL');
export const TMDB_API_KEY = requireEnv('TMDB_API_KEY');

const TMDB_TIMEOUT_MS = 10_000;

/**
 * Performs an authenticated GET request to the TMDB API.
 * @param path - The API path (e.g. `/movie/550`), without the base URL.
 * @param params - Optional query parameters to append (excluding api_key).
 * @returns The parsed JSON response typed as T.
 */
export async function tmdbFetch<T>(
  path: string,
  params: Record<string, string> = {},
): Promise<T> {
  const url = new URL(`${TMDB_BASE_URL}${path}`);
  url.searchParams.set('api_key', TMDB_API_KEY);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const body = await fetchUpstreamJson(
    { service: 'TMDB', url, label: path, timeoutMs: TMDB_TIMEOUT_MS },
    'Not found on TMDB.',
  );
  return body as T;
}
