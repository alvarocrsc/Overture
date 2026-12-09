import { fetchUpstreamJson } from '../utils/upstream-fetch';
import { requireEnv } from './env';

const YOUTUBE_BASE_URL = 'https://www.googleapis.com/youtube/v3';
const YOUTUBE_API_KEY = requireEnv('YOUTUBE_API_KEY');
const YOUTUBE_TIMEOUT_MS = 10_000;

interface YoutubeSearchResult {
  items: Array<{
    id: { videoId: string };
    snippet: { title: string; channelTitle: string };
  }>;
}

/**
 * Searches YouTube for a video matching the query.
 *
 * Costs 100 quota units per call (out of a 10,000/day free quota) — this
 * function must only ever be called as a last-resort fallback, and callers MUST
 * cache the result to avoid repeat calls for the same title.
 *
 * @param searchQuery - The free-text search query (e.g. "Dune 2021 official trailer").
 * @returns The parsed YouTube search response (up to 5 embeddable video items).
 */
export async function youtubeSearch(searchQuery: string): Promise<YoutubeSearchResult> {
  const params = new URLSearchParams({
    key: YOUTUBE_API_KEY,
    part: 'snippet',
    type: 'video',
    maxResults: '5',
    videoEmbeddable: 'true',
    q: searchQuery,
  });

  const body = await fetchUpstreamJson({
    service: 'YouTube',
    url: new URL(`${YOUTUBE_BASE_URL}/search?${params.toString()}`),
    label: 'search',
    timeoutMs: YOUTUBE_TIMEOUT_MS,
  });
  return body as YoutubeSearchResult;
}

interface YoutubeVideosResult {
  items: Array<{
    id: string;
    contentDetails: { duration: string };
  }>;
}

export async function youtubeVideoDurations(
  videoIds: readonly string[],
): Promise<Map<string, number>> {
  const params = new URLSearchParams({
    key: YOUTUBE_API_KEY,
    part: 'contentDetails',
    id: videoIds.join(','),
  });

  const body = await fetchUpstreamJson({
    service: 'YouTube',
    url: new URL(`${YOUTUBE_BASE_URL}/videos?${params.toString()}`),
    label: 'videos',
    timeoutMs: YOUTUBE_TIMEOUT_MS,
  });
  const { items } = body as YoutubeVideosResult;
  return new Map(items.map((item) => [item.id, parseIsoDuration(item.contentDetails.duration)]));
}

/**
 * Parses an ISO 8601 duration (e.g. 'PT2M31S') into a total number of seconds.
 * @param iso - The ISO 8601 duration string.
 * @returns The duration in whole seconds (0 when unparseable).
 */
function parseIsoDuration(iso: string): number {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const [, h, m, s] = match;
  return (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0);
}
