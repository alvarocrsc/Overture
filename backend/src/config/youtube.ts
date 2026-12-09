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

function parseIsoDuration(iso: string): number {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const [, h, m, s] = match;
  return (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0);
}
