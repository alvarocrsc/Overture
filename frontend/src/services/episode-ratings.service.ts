import api from '@/src/lib/api';
import type {
  CreateEpisodeRatingPayload,
  EpisodeListRow,
  EpisodeRatingsGrid,
  RatingSource,
  SeasonSummary,
} from '@/src/types/episode-ratings.types';

interface ApiEnvelope<T> {
  data: T;
  message?: string;
}

export async function fetchSeasonSummaries(
  tmdbId: number,
  source: RatingSource,
): Promise<SeasonSummary[]> {
  const res = await api.get<ApiEnvelope<SeasonSummary[]>>(
    `/series/${tmdbId}/seasons`,
    { params: { type: source } },
  );
  return res.data.data;
}

export async function fetchEpisodeRatingsGrid(
  tmdbId: number,
  source: RatingSource,
): Promise<EpisodeRatingsGrid> {
  const res = await api.get<ApiEnvelope<EpisodeRatingsGrid>>(
    `/series/${tmdbId}/episode-ratings`,
    { params: { type: source } },
  );
  return res.data.data;
}

export async function fetchSeasonEpisodes(
  tmdbId: number,
  seasonNumber: number,
  source: RatingSource,
): Promise<EpisodeListRow[]> {
  const res = await api.get<ApiEnvelope<EpisodeListRow[]>>(
    `/series/${tmdbId}/season/${seasonNumber}`,
    { params: { type: source } },
  );
  return res.data.data;
}

export async function logEntireSeason(
  tmdbId: number,
  seasonNumber: number,
): Promise<{ loggedCount: number }> {
  const res = await api.post<ApiEnvelope<{ loggedCount: number }>>(
    `/series/${tmdbId}/season/${seasonNumber}/log-all`,
  );
  return res.data.data;
}

export async function createEpisodeRating(
  payload: CreateEpisodeRatingPayload,
): Promise<{ episodeRatingId: number; episodeReviewId: number | null }> {
  const res = await api.post<
    ApiEnvelope<{ episodeRatingId: number; episodeReviewId: number | null }>
  >('/episode-ratings', payload);
  return res.data.data;
}
