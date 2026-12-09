import { query, executeMany } from '../config/db';
import type { Transaction } from '../config/db';
import { tmdbFetch } from '../config/tmdb';
import { AppError } from '../utils/app-error';
import type { TmdbEpisode, TmdbSeasonDetail, TmdbSeasonSummary } from '../types/tmdb.types';

const CACHE_TTL_DAYS = 7;

const SPECIALS_SEASON_NUMBER = 0;

export async function cacheSeasonsFromSeriesPayload(
  localSeriesId: number,
  tmdbSeasons: readonly TmdbSeasonSummary[] | undefined,
  tx: Transaction,
): Promise<void> {
  const rows = (tmdbSeasons ?? [])
    .filter((season) => season.season_number !== SPECIALS_SEASON_NUMBER)
    .map((season) => [
      localSeriesId,
      season.id,
      season.season_number,
      season.name || null,
      season.overview || null,
      season.poster_path ?? null,
      season.air_date || null,
      season.episode_count ?? null,
    ]);
  if (rows.length === 0) return;
  await executeMany(
    `INSERT INTO seasons
       (series_id, tmdb_season_id, season_number, name, overview, poster_path,
        air_date, episode_count)
     VALUES ?
     ON DUPLICATE KEY UPDATE
       name          = VALUES(name),
       overview      = VALUES(overview),
       poster_path   = VALUES(poster_path),
       air_date      = VALUES(air_date),
       episode_count = VALUES(episode_count),
       cached_at     = NOW()`,
    [rows],
    tx,
  );
}

export async function ensureSeasonEpisodesCached(
  localSeriesId: number,
  tmdbSeriesId: number,
  seasonNumber: number,
): Promise<{ seasonId: number }> {
  const [season] = await query<{ id: number }>(
    `SELECT id FROM seasons WHERE series_id = ? AND season_number = ? LIMIT 1`,
    [localSeriesId, seasonNumber],
  );
  if (!season) {
    throw new AppError('Season not found for this series', 404);
  }
  const seasonId = season.id;

  const [freshness] = await query<{ total: number; is_fresh: number }>(
    `SELECT COUNT(*) AS total,
            COALESCE(MAX(cached_at) > NOW() - INTERVAL ? DAY, 0) AS is_fresh
       FROM episodes
      WHERE season_id = ?`,
    [CACHE_TTL_DAYS, seasonId],
  );

  if (freshness && freshness.total > 0 && Number(freshness.is_fresh) === 1) {
    return { seasonId };
  }

  const tmdbSeason = await tmdbFetch<TmdbSeasonDetail>(
    `/tv/${tmdbSeriesId}/season/${seasonNumber}`,
  );

  await cacheSeasonEpisodes(seasonId, localSeriesId, seasonNumber, tmdbSeason.episodes);

  return { seasonId };
}

async function cacheSeasonEpisodes(
  seasonId: number,
  localSeriesId: number,
  seasonNumber: number,
  episodes: readonly TmdbEpisode[],
): Promise<void> {
  if (episodes.length === 0) return;
  const rows = episodes.map((episode) => [
    seasonId,
    localSeriesId,
    episode.id,
    seasonNumber,
    episode.episode_number,
    episode.name || null,
    episode.overview || null,
    episode.still_path ?? null,
    episode.air_date || null,
    episode.runtime ?? null,
    episode.vote_average ?? null,
  ]);
  await executeMany(
    `INSERT INTO episodes
       (season_id, series_id, tmdb_episode_id, season_number, episode_number,
        name, overview, still_path, air_date, runtime_min, tmdb_rating)
     VALUES ?
     ON DUPLICATE KEY UPDATE
       name        = VALUES(name),
       overview    = VALUES(overview),
       still_path  = VALUES(still_path),
       air_date    = VALUES(air_date),
       runtime_min = VALUES(runtime_min),
       tmdb_rating = VALUES(tmdb_rating),
       cached_at   = NOW()`,
    [rows],
  );
}

export async function resolveEpisodeId(
  localSeriesId: number,
  tmdbSeriesId: number,
  seasonNumber: number,
  episodeNumber: number,
): Promise<number> {
  const [existing] = await query<{ id: number }>(
    `SELECT id FROM episodes
      WHERE series_id = ? AND season_number = ? AND episode_number = ? LIMIT 1`,
    [localSeriesId, seasonNumber, episodeNumber],
  );
  if (existing) return existing.id;

  await ensureSeasonEpisodesCached(localSeriesId, tmdbSeriesId, seasonNumber);

  const [resolved] = await query<{ id: number }>(
    `SELECT id FROM episodes
      WHERE series_id = ? AND season_number = ? AND episode_number = ? LIMIT 1`,
    [localSeriesId, seasonNumber, episodeNumber],
  );
  if (!resolved) {
    throw new AppError('Episode not found', 404);
  }
  return resolved.id;
}

export async function resolveLocalSeriesId(tmdbId: number): Promise<number> {
  const [series] = await query<{ id: number }>(
    `SELECT id FROM series WHERE tmdb_id = ? LIMIT 1`,
    [tmdbId],
  );
  if (!series) {
    throw new AppError('Series not found', 404);
  }
  return series.id;
}
