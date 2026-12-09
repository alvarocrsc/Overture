import { query, queryMany, execute, executeMany, sqlInteger, withTransaction } from '../config/db';
import type { Transaction } from '../config/db';
import * as tmdbService from './tmdb.service';
import { getTitleCredits, toCreditValues } from './credits.service';
import type { TitleCredits } from './credits.service';
import { upsertGenres } from './genres.service';
import type { TmdbGenre } from './genres.service';
import { getTitleTrailer } from './trailer.service';
import type { TrailerResult } from './trailer.service';
import { cacheSeasonsFromSeriesPayload } from './season-cache.service';
import { AppError } from '../utils/app-error';
import { createUpstreamCache } from '../utils/upstream-cache';
import type { Series } from '../models/series.model';
import type { TmdbSeries, TmdbSeriesDetail, TmdbImage } from '../types/tmdb.types';

/** A Series row enriched with its genre list. Genre IDs are TMDB genre IDs. */
export interface SeriesWithGenres extends Series {
  genres: Array<{ id: number; name: string }>;
}

/** Categorised image assets returned by getSeriesImages. */
export interface SeriesImagesResponse {
  /** Backdrops with an English title baked in (iso_639_1 = 'en'). */
  titledBackdrops: TmdbImage[];
  /** Language-neutral clean backdrops (iso_639_1 = null). */
  cleanBackdrops: TmdbImage[];
  posters: TmdbImage[];
  logos: TmdbImage[];
}

type SeriesListName = 'trending' | 'on-the-air';

const HOUR_MS = 60 * 60 * 1000;

const SERIES_LIST_TTL_MS: Record<SeriesListName, number> = {
  trending: HOUR_MS,
  'on-the-air': 6 * HOUR_MS,
};

const SERIES_LIST_CACHE_BYTES = 1024 * 1024;

const seriesLists = createUpstreamCache<SeriesListName, readonly TmdbSeries[]>({
  name: 'TMDB series list',
  maxBytes: SERIES_LIST_CACHE_BYTES,
  keyOf: (list) => list,
  ttlMsOf: (list) => SERIES_LIST_TTL_MS[list],
  load: loadSeriesList,
});

const seriesImports = new Map<number, Promise<SeriesWithGenres>>();

function seriesRow(series: TmdbSeries | TmdbSeriesDetail): Array<string | number | null> {
  const detail = 'number_of_seasons' in series ? series : null;
  return [
    series.id,
    series.name,
    series.original_name ?? null,
    series.overview ?? null,
    series.poster_path ?? null,
    series.backdrop_path ?? null,
    series.first_air_date || null,
    detail?.last_air_date ?? null,
    detail?.number_of_seasons ?? null,
    detail?.number_of_episodes ?? null,
    series.episode_run_time?.[0] ?? null,
    detail?.status ?? null,
    series.original_language ?? null,
    series.vote_average ?? null,
    series.popularity ?? null,
  ];
}

// List endpoints carry no season counts, status or runtime, so a NULL never
// overwrites a value a detail response already cached. Rows go in tmdb_id
// order so two concurrent batches lock them in the same order.
export async function upsertSeriesBatch(
  series: ReadonlyArray<TmdbSeries | TmdbSeriesDetail>,
  tx?: Transaction,
): Promise<void> {
  if (series.length === 0) return;
  const rows = [...series].sort((a, b) => a.id - b.id).map(seriesRow);
  await executeMany(
    `INSERT INTO series
       (tmdb_id, title, original_title, overview, poster_path, backdrop_path,
        first_air_date, last_air_date, seasons_count, episodes_count,
        episode_runtime, status, original_language, tmdb_rating, tmdb_popularity)
     VALUES ?
     ON DUPLICATE KEY UPDATE
       title             = VALUES(title),
       original_title    = VALUES(original_title),
       overview          = VALUES(overview),
       poster_path       = VALUES(poster_path),
       backdrop_path     = VALUES(backdrop_path),
       first_air_date    = VALUES(first_air_date),
       last_air_date     = COALESCE(VALUES(last_air_date), last_air_date),
       seasons_count     = COALESCE(VALUES(seasons_count), seasons_count),
       episodes_count    = COALESCE(VALUES(episodes_count), episodes_count),
       episode_runtime   = COALESCE(VALUES(episode_runtime), episode_runtime),
       status            = COALESCE(VALUES(status), status),
       original_language = VALUES(original_language),
       tmdb_rating       = VALUES(tmdb_rating),
       tmdb_popularity   = VALUES(tmdb_popularity),
       cached_at         = NOW()`,
    [rows],
    tx,
  );
}

async function loadGenresForSeries(
  seriesId: number,
): Promise<Array<{ id: number; name: string }>> {
  return query<{ id: number; name: string }>(
    `SELECT g.tmdb_genre_id AS id, g.name
     FROM genres g
     JOIN series_genres sg ON sg.genre_id = g.id
     WHERE sg.series_id = ? AND g.tmdb_genre_id IS NOT NULL`,
    [seriesId],
  );
}

async function loadSeriesList(list: SeriesListName): Promise<readonly TmdbSeries[]> {
  const series =
    list === 'trending' ? await tmdbService.getTrendingSeries() : await tmdbService.getNewSeries();
  await upsertSeriesBatch(series);
  return series;
}

export async function getTrendingSeries(userId: number | null = null): Promise<TmdbSeries[]> {
  return applySeriesDisplayPrefs(await seriesLists('trending'), userId);
}

export async function getNewSeries(userId: number | null = null): Promise<TmdbSeries[]> {
  return applySeriesDisplayPrefs(await seriesLists('on-the-air'), userId);
}

export async function searchSeries(
  searchQuery: string,
  userId: number | null = null,
): Promise<TmdbSeries[]> {
  const { results } = await tmdbService.searchSeries(searchQuery);
  await upsertSeriesBatch(results);
  return applySeriesDisplayPrefs(results, userId);
}

export async function applySeriesDisplayPrefs<T extends TmdbSeries>(
  items: readonly T[],
  userId: number | null,
): Promise<T[]> {
  if (userId === null || items.length === 0) return [...items];
  const tmdbIds = items.map((s) => s.id);
  const rows = await queryMany<{
    tmdb_id: number;
    custom_poster_path: string | null;
    custom_backdrop_path: string | null;
  }>(
    `SELECT s.tmdb_id, p.custom_poster_path, p.custom_backdrop_path
     FROM user_title_display_prefs p
     JOIN series s ON s.id = p.series_id
     WHERE p.user_id = ? AND s.tmdb_id IN (?)`,
    [userId, tmdbIds],
  );
  const map = new Map(rows.map((r) => [r.tmdb_id, r]));
  return items.map((s) => {
    const override = map.get(s.id);
    if (!override) return s;
    return {
      ...s,
      poster_path: override.custom_poster_path ?? s.poster_path,
      backdrop_path: override.custom_backdrop_path ?? s.backdrop_path,
    };
  });
}

// A series counts as cached only once a detail import gave it its season
// count; list endpoints write rows without one.
export async function getSeriesById(tmdbId: number): Promise<SeriesWithGenres> {
  const [cached] = await query<Series>(
    `SELECT id, tmdb_id, title, original_title, overview, poster_path,
            backdrop_path, first_air_date, last_air_date, seasons_count,
            episodes_count, episode_runtime, status, original_language,
            tmdb_rating, tmdb_popularity, cached_at
     FROM series
     WHERE tmdb_id = ?
       AND cached_at > NOW() - INTERVAL 7 DAY
       AND seasons_count IS NOT NULL`,
    [tmdbId],
  );

  if (cached) {
    const genres = await loadGenresForSeries(cached.id);
    return { ...cached, genres };
  }
  return importSeries(tmdbId);
}

function importSeries(tmdbId: number): Promise<SeriesWithGenres> {
  const running = seriesImports.get(tmdbId);
  if (running) return running;
  const started = runSeriesImport(tmdbId).finally(() => {
    seriesImports.delete(tmdbId);
  });
  seriesImports.set(tmdbId, started);
  return started;
}

async function runSeriesImport(tmdbId: number): Promise<SeriesWithGenres> {
  const [detail, credits] = await Promise.all([
    tmdbService.getSeriesById(tmdbId),
    getTitleCredits('series', tmdbId),
  ]);

  const seriesId = await withTransaction(async (tx) => {
    await upsertSeriesBatch([detail], tx);
    const [row] = await query<{ id: number }>(`SELECT id FROM series WHERE tmdb_id = ?`, [tmdbId], tx);
    if (!row) {
      throw new AppError('Series cache write failed unexpectedly', 500);
    }
    await cacheSeasonsFromSeriesPayload(row.id, detail.seasons, tx);
    await replaceSeriesGenres(row.id, detail.genres, tx);
    await replaceSeriesCredits(row.id, credits, tx);
    return row.id;
  });

  return {
    id: seriesId,
    tmdb_id: detail.id,
    title: detail.name,
    original_title: detail.original_name ?? null,
    overview: detail.overview ?? null,
    poster_path: detail.poster_path ?? null,
    backdrop_path: detail.backdrop_path ?? null,
    first_air_date: detail.first_air_date || null,
    last_air_date: detail.last_air_date ?? null,
    seasons_count: detail.number_of_seasons ?? null,
    episodes_count: detail.number_of_episodes ?? null,
    episode_runtime: detail.episode_run_time?.[0] ?? null,
    status: detail.status ?? null,
    original_language: detail.original_language ?? null,
    tmdb_rating: detail.vote_average ?? null,
    tmdb_popularity: detail.popularity ?? null,
    cached_at: new Date(),
    genres: detail.genres,
  };
}

async function replaceSeriesGenres(
  seriesId: number,
  genres: readonly TmdbGenre[],
  tx: Transaction,
): Promise<void> {
  await upsertGenres(genres, tx);
  await execute(`DELETE FROM series_genres WHERE series_id = ?`, [seriesId], tx);
  if (genres.length === 0) return;
  await executeMany(
    `INSERT INTO series_genres (series_id, genre_id)
     SELECT ?, id FROM genres WHERE tmdb_genre_id IN (?)`,
    [seriesId, genres.map((genre) => genre.id)],
    tx,
  );
}

async function replaceSeriesCredits(
  seriesId: number,
  credits: TitleCredits,
  tx: Transaction,
): Promise<void> {
  await execute(`DELETE FROM series_credits WHERE series_id = ?`, [seriesId], tx);
  const rows = toCreditValues(seriesId, credits);
  if (rows.length === 0) return;
  await executeMany(
    `INSERT INTO series_credits
       (series_id, person_tmdb_id, person_name, role, character_name,
        profile_path, popularity, cast_order)
     VALUES ?
     ON DUPLICATE KEY UPDATE id = id`,
    [rows],
    tx,
  );
}

export function getSeriesTrailer(tmdbId: number): Promise<TrailerResult | null> {
  return getTitleTrailer('series', tmdbId, importSeries);
}

export async function getSeriesImages(tmdbId: number): Promise<SeriesImagesResponse> {
  const images = await tmdbService.getSeriesImages(tmdbId);
  return {
    titledBackdrops: images.backdrops.filter((img) => img.iso_639_1 === 'en'),
    cleanBackdrops: images.backdrops.filter((img) => img.iso_639_1 === null),
    posters: images.posters,
    logos: images.logos,
  };
}

export function getSeriesCredits(tmdbId: number): Promise<TitleCredits> {
  return getTitleCredits('series', tmdbId);
}

// ─── Detail enrichment ───────────────────────────────────────────────────────

/** Per-user enrichment fields layered on top of the base series cache. */
export interface SeriesUserContext {
  is_logged: boolean;
  is_in_watchlist: boolean;
  /** ID of the watchlist row when is_in_watchlist is true, else null. */
  watchlist_id: number | null;
  is_liked: boolean;
  user_rating: number | null;
  user_log_count: number;
}

/** Custom display paths the authenticated user has saved for this title. */
export interface SeriesDisplayPrefs {
  custom_poster_path: string | null;
  custom_backdrop_path: string | null;
}

/** Full series detail returned by GET /series/:tmdbId. */
export interface SeriesDetailResponse extends SeriesWithGenres {
  custom_poster_path: string | null;
  custom_backdrop_path: string | null;
  is_logged: boolean;
  is_in_watchlist: boolean;
  /** ID of the watchlist row when is_in_watchlist is true, else null. */
  watchlist_id: number | null;
  is_liked: boolean;
  user_rating: number | null;
  user_log_count: number;
}

async function loadSeriesUserContext(
  seriesId: number,
  userId: number | null,
): Promise<SeriesUserContext> {
  if (userId === null) {
    return {
      is_logged: false,
      is_in_watchlist: false,
      watchlist_id: null,
      is_liked: false,
      user_rating: null,
      user_log_count: 0,
    };
  }

  const [ratingAgg] = await query<{
    log_count: number;
    latest_value: number | null;
  }>(
    `SELECT COUNT(*) AS log_count,
            (SELECT value FROM ratings
             WHERE user_id = ? AND series_id = ?
             ORDER BY created_at DESC LIMIT 1) AS latest_value
     FROM ratings
     WHERE user_id = ? AND series_id = ?`,
    [userId, seriesId, userId, seriesId],
  );

  const [watchlistRow] = await query<{ watchlist_id: number }>(
    `SELECT w.id AS watchlist_id
     FROM watchlist w
     WHERE w.user_id = ? AND w.series_id = ?
     LIMIT 1`,
    [userId, seriesId],
  );

  const [likeRow] = await query<{ id: number }>(
    `SELECT id FROM title_likes WHERE user_id = ? AND series_id = ? LIMIT 1`,
    [userId, seriesId],
  );

  const logCount = Number(ratingAgg?.log_count ?? 0);
  const latestValue =
    ratingAgg?.latest_value !== null && ratingAgg?.latest_value !== undefined
      ? Number(ratingAgg.latest_value)
      : null;

  return {
    is_logged: logCount > 0,
    is_in_watchlist: Boolean(watchlistRow),
    watchlist_id: watchlistRow?.watchlist_id ?? null,
    is_liked: Boolean(likeRow),
    user_rating: latestValue,
    user_log_count: logCount,
  };
}

async function loadSeriesDisplayPrefs(
  seriesId: number,
  userId: number | null,
): Promise<SeriesDisplayPrefs> {
  if (userId === null) {
    return { custom_poster_path: null, custom_backdrop_path: null };
  }
  const [row] = await query<SeriesDisplayPrefs>(
    `SELECT custom_poster_path, custom_backdrop_path
     FROM user_title_display_prefs
     WHERE user_id = ? AND series_id = ?
     LIMIT 1`,
    [userId, seriesId],
  );
  return {
    custom_poster_path: row?.custom_poster_path ?? null,
    custom_backdrop_path: row?.custom_backdrop_path ?? null,
  };
}

/**
 * Returns full series detail enriched with per-user context and display prefs.
 */
export async function getSeriesDetail(
  tmdbId: number,
  userId: number | null,
): Promise<SeriesDetailResponse> {
  const base = await getSeriesById(tmdbId);
  const [userCtx, displayPrefs] = await Promise.all([
    loadSeriesUserContext(base.id, userId),
    loadSeriesDisplayPrefs(base.id, userId),
  ]);
  return {
    ...base,
    custom_poster_path: displayPrefs.custom_poster_path,
    custom_backdrop_path: displayPrefs.custom_backdrop_path,
    ...userCtx,
  };
}

// ─── Rating distribution ─────────────────────────────────────────────────────

export interface SeriesDistributionBin {
  value: number;
  count: number;
}

export interface SeriesDistributionResponse {
  distribution: SeriesDistributionBin[];
  average: number | null;
}

export async function getSeriesRatingDistribution(
  tmdbId: number,
): Promise<SeriesDistributionResponse> {
  const [s] = await query<{ id: number }>(
    `SELECT id FROM series WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!s) return { distribution: [], average: null };

  const [rows, [avgRow]] = await Promise.all([
    query<{ value: number | string; count: number | string }>(
      `SELECT value, COUNT(*) AS count
       FROM ratings
       WHERE series_id = ? AND is_rewatch = 0
       GROUP BY value
       ORDER BY value ASC`,
      [s.id],
    ),
    query<{ avg: number | string | null }>(
      `SELECT AVG(value) AS avg FROM ratings
       WHERE series_id = ? AND is_rewatch = 0`,
      [s.id],
    ),
  ]);

  return {
    distribution: rows.map((r) => ({
      value: Number(r.value),
      count: Number(r.count),
    })),
    average:
      avgRow?.avg !== null && avgRow?.avg !== undefined
        ? Number(avgRow.avg)
        : null,
  };
}

// ─── Watched by / Want to watch ──────────────────────────────────────────────

export interface SeriesWatchedByRow {
  user_id: number;
  username: string;
  avatar_url: string | null;
  rating: number | null;
  is_rewatch: boolean;
  has_review: boolean;
  review_id: number | null;
}

export interface SeriesWatchlistedByRow {
  user_id: number;
  username: string;
  avatar_url: string | null;
}

const SOCIAL_LIMIT = 20;

export async function getSeriesWatchedBy(
  tmdbId: number,
  userId: number | null,
): Promise<SeriesWatchedByRow[]> {
  const [s] = await query<{ id: number }>(
    `SELECT id FROM series WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!s) return [];

  const rows = await query<{
    user_id: number;
    username: string;
    avatar_url: string | null;
    rating: number | string;
    is_rewatch: number;
    has_review: number;
    review_id: number | null;
    is_friend: number;
  }>(
    `SELECT
       u.id AS user_id,
       u.username,
       u.avatar_url,
       r.value AS rating,
       r.is_rewatch,
       (CASE WHEN rv.id IS NOT NULL THEN 1 ELSE 0 END) AS has_review,
       rv.id AS review_id,
       (CASE WHEN ? IS NOT NULL AND f.follower_id IS NOT NULL THEN 1 ELSE 0 END) AS is_friend
     FROM (
       SELECT r2.*,
              ROW_NUMBER() OVER (
                PARTITION BY r2.user_id
                ORDER BY r2.watched_on DESC, r2.created_at DESC, r2.id DESC
              ) AS rn
         FROM ratings r2
        WHERE r2.series_id = ?
     ) r
     JOIN users u ON u.id = r.user_id
     LEFT JOIN reviews rv ON rv.rating_id = r.id
     LEFT JOIN follows f ON f.follower_id = ? AND f.following_id = u.id
     WHERE r.rn = 1
       AND (? IS NULL OR u.id != ?)
     ORDER BY is_friend DESC, r.created_at DESC, r.id DESC
     LIMIT ?`,
    [userId, s.id, userId, userId, userId, sqlInteger(SOCIAL_LIMIT)],
  );

  return rows.map((r) => ({
    user_id: r.user_id,
    username: r.username,
    avatar_url: r.avatar_url,
    rating: Number(r.rating),
    is_rewatch: Boolean(r.is_rewatch),
    has_review: Boolean(r.has_review),
    review_id: r.review_id,
  }));
}

export async function getSeriesWatchlistedBy(
  tmdbId: number,
  userId: number | null,
): Promise<SeriesWatchlistedByRow[]> {
  const [s] = await query<{ id: number }>(
    `SELECT id FROM series WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!s) return [];

  const rows = await query<{
    user_id: number;
    username: string;
    avatar_url: string | null;
    is_friend: number;
  }>(
    `SELECT
       u.id AS user_id,
       u.username,
       u.avatar_url,
       (CASE WHEN ? IS NOT NULL AND f.follower_id IS NOT NULL THEN 1 ELSE 0 END) AS is_friend
     FROM watchlist w
     JOIN users u ON u.id = w.user_id
     LEFT JOIN follows f ON f.follower_id = ? AND f.following_id = u.id
     WHERE w.series_id = ?
       AND (? IS NULL OR u.id != ?)
     ORDER BY is_friend DESC, w.added_at DESC
     LIMIT ?`,
    [userId, userId, s.id, userId, userId, sqlInteger(SOCIAL_LIMIT)],
  );

  return rows.map((r) => ({
    user_id: r.user_id,
    username: r.username,
    avatar_url: r.avatar_url,
  }));
}

// ─── My logs ─────────────────────────────────────────────────────────────────

export interface SeriesMyLogRow {
  id: number;
  value: number;
  watched_on: string | null;
  is_rewatch: boolean;
  review_id: number | null;
  created_at: Date;
}

export async function getSeriesMyLogs(
  tmdbId: number,
  userId: number,
): Promise<SeriesMyLogRow[]> {
  const [s] = await query<{ id: number }>(
    `SELECT id FROM series WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!s) return [];

  const rows = await query<{
    id: number;
    value: number | string;
    watched_on: string | null;
    is_rewatch: number;
    review_id: number | null;
    created_at: Date;
  }>(
    `SELECT r.id, r.value, r.watched_on, r.is_rewatch, rv.id AS review_id, r.created_at
     FROM ratings r
     LEFT JOIN reviews rv ON rv.rating_id = r.id
     WHERE r.user_id = ? AND r.series_id = ?
     ORDER BY r.created_at DESC`,
    [userId, s.id],
  );

  return rows.map((r) => ({
    id: r.id,
    value: Number(r.value),
    watched_on: r.watched_on,
    is_rewatch: Boolean(r.is_rewatch),
    review_id: r.review_id,
    created_at: r.created_at,
  }));
}

// ─── Display prefs ───────────────────────────────────────────────────────────

export async function getSeriesDisplayPrefs(
  tmdbId: number,
  userId: number,
): Promise<SeriesDisplayPrefs | null> {
  const [s] = await query<{ id: number }>(
    `SELECT id FROM series WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!s) return null;
  const [row] = await query<SeriesDisplayPrefs>(
    `SELECT custom_poster_path, custom_backdrop_path
     FROM user_title_display_prefs
     WHERE user_id = ? AND series_id = ? LIMIT 1`,
    [userId, s.id],
  );
  return row
    ? {
        custom_poster_path: row.custom_poster_path ?? null,
        custom_backdrop_path: row.custom_backdrop_path ?? null,
      }
    : null;
}

export async function setSeriesDisplayPrefs(
  tmdbId: number,
  userId: number,
  posterPath: string | null | undefined,
  backdropPath: string | null | undefined,
): Promise<SeriesDisplayPrefs> {
  const base = await getSeriesById(tmdbId);
  const seriesId = base.id;

  const [existing] = await query<SeriesDisplayPrefs>(
    `SELECT custom_poster_path, custom_backdrop_path
     FROM user_title_display_prefs
     WHERE user_id = ? AND series_id = ? LIMIT 1`,
    [userId, seriesId],
  );

  const nextPoster =
    posterPath === undefined
      ? existing?.custom_poster_path ?? null
      : posterPath;
  const nextBackdrop =
    backdropPath === undefined
      ? existing?.custom_backdrop_path ?? null
      : backdropPath;

  await execute(
    `INSERT INTO user_title_display_prefs
       (user_id, series_id, custom_poster_path, custom_backdrop_path)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       custom_poster_path   = VALUES(custom_poster_path),
       custom_backdrop_path = VALUES(custom_backdrop_path)`,
    [userId, seriesId, nextPoster, nextBackdrop],
  );

  return {
    custom_poster_path: nextPoster,
    custom_backdrop_path: nextBackdrop,
  };
}

// ─── Likes ───────────────────────────────────────────────────────────────────

/**
 * Hearts a series for the authenticated user. Idempotent — re-liking silently
 * succeeds. Throws 404 if the series does not exist (after the local cache
 * hydration handled by getSeriesById).
 * @param tmdbId - The TMDB series ID.
 * @param userId - Authenticated user ID.
 */
export async function likeSeries(tmdbId: number, userId: number): Promise<void> {
  const base = await getSeriesById(tmdbId);
  await execute(
    `INSERT IGNORE INTO title_likes (user_id, series_id) VALUES (?, ?)`,
    [userId, base.id],
  );
}

/**
 * Removes a heart on a series for the authenticated user. Idempotent — a
 * missing row is treated as success.
 * @param tmdbId - The TMDB series ID.
 * @param userId - Authenticated user ID.
 */
export async function unlikeSeries(tmdbId: number, userId: number): Promise<void> {
  const [s] = await query<{ id: number }>(
    `SELECT id FROM series WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!s) return;
  await execute(
    `DELETE FROM title_likes WHERE user_id = ? AND series_id = ?`,
    [userId, s.id],
  );
}
