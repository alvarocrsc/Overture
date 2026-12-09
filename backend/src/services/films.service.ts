import { query, queryMany, execute, executeMany, sqlInteger, withTransaction } from '../config/db';
import type { Transaction } from '../config/db';
import * as tmdbService from './tmdb.service';
import { getFilmDirectorName, getTitleCredits, toCreditValues } from './credits.service';
import type { TitleCredits } from './credits.service';
import { upsertGenres } from './genres.service';
import type { TmdbGenre } from './genres.service';
import { getTitleTrailer } from './trailer.service';
import type { TrailerResult } from './trailer.service';
import { AppError } from '../utils/app-error';
import { createUpstreamCache } from '../utils/upstream-cache';
import type { Film } from '../models/film.model';
import type { TmdbMovie, TmdbImage } from '../types/tmdb.types';

/** A film row projected for search/discovery responses. */
export interface FilmSearchResult {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  /** Backdrop file path. Present on trending/now-playing responses, may be null. */
  backdrop_path?: string | null;
  /** Plot synopsis from TMDB. Present on trending/now-playing responses. */
  overview?: string;
  /** ISO release date string from TMDB. */
  release_date?: string | null;
  /** TMDB vote_average (0–10 scale). */
  tmdb_rating?: number | null;
  /** Director name resolved from TMDB credits. May be null on slim projections. */
  director?: string | null;
}

/** Paginated response returned by trending and search endpoints. */
export interface PaginatedFilmsResult {
  data: FilmSearchResult[];
  page: number;
  total_pages: number;
}

/** A Film row enriched with its genre list. Genre IDs are TMDB genre IDs. */
export interface FilmWithGenres extends Film {
  genres: Array<{ id: number; name: string }>;
}

/** Categorised image assets returned by getFilmImages. */
export interface FilmImagesResponse {
  /** Backdrops with an English title baked in (iso_639_1 = 'en'). */
  titledBackdrops: TmdbImage[];
  /** Language-neutral clean backdrops (iso_639_1 = null). */
  cleanBackdrops: TmdbImage[];
  posters: TmdbImage[];
  logos: TmdbImage[];
}

type FilmListName = 'trending' | 'top-rated' | 'now-playing';

interface FilmListKey {
  list: FilmListName;
  page: number;
}

interface FilmListPage {
  readonly films: readonly TmdbMovie[];
  readonly directors: readonly (string | null)[];
  readonly totalPages: number;
}

const HOUR_MS = 60 * 60 * 1000;

const FILM_LIST_TTL_MS: Record<FilmListName, number> = {
  trending: HOUR_MS,
  'top-rated': 24 * HOUR_MS,
  'now-playing': 6 * HOUR_MS,
};

const FILM_LIST_CACHE_BYTES = 2 * 1024 * 1024;

const filmListPages = createUpstreamCache<FilmListKey, FilmListPage>({
  name: 'TMDB film list',
  maxBytes: FILM_LIST_CACHE_BYTES,
  keyOf: ({ list, page }) => `${list}:${page}`,
  ttlMsOf: ({ list }) => FILM_LIST_TTL_MS[list],
  load: loadFilmListPage,
});

const filmImports = new Map<number, Promise<FilmWithGenres>>();

function taglineOf(film: TmdbMovie): string | null {
  return 'tagline' in film && typeof film.tagline === 'string' && film.tagline !== ''
    ? film.tagline
    : null;
}

function filmRow(film: TmdbMovie): Array<string | number | null> {
  return [
    film.id,
    film.title,
    film.original_title ?? null,
    film.overview ?? null,
    taglineOf(film),
    film.poster_path ?? null,
    film.backdrop_path ?? null,
    film.release_date || null,
    film.runtime ?? null,
    film.original_language ?? null,
    film.vote_average ?? null,
    film.popularity ?? null,
  ];
}

// List endpoints carry no runtime or tagline, so a NULL never overwrites a
// value a detail response already cached. Rows go in tmdb_id order so two
// concurrent batches lock them in the same order.
export async function upsertFilms(films: readonly TmdbMovie[], tx?: Transaction): Promise<void> {
  if (films.length === 0) return;
  const rows = [...films].sort((a, b) => a.id - b.id).map(filmRow);
  await executeMany(
    `INSERT INTO films
       (tmdb_id, title, original_title, overview, tagline, poster_path, backdrop_path,
        release_date, runtime_min, original_language, tmdb_rating, tmdb_popularity)
     VALUES ?
     ON DUPLICATE KEY UPDATE
       title             = VALUES(title),
       original_title    = VALUES(original_title),
       overview          = VALUES(overview),
       tagline           = COALESCE(VALUES(tagline), tagline),
       poster_path       = VALUES(poster_path),
       backdrop_path     = VALUES(backdrop_path),
       release_date      = VALUES(release_date),
       runtime_min       = COALESCE(VALUES(runtime_min), runtime_min),
       original_language = VALUES(original_language),
       tmdb_rating       = VALUES(tmdb_rating),
       tmdb_popularity   = VALUES(tmdb_popularity),
       cached_at         = NOW()`,
    [rows],
    tx,
  );
}

async function loadGenresForFilm(
  filmId: number,
): Promise<Array<{ id: number; name: string }>> {
  return query<{ id: number; name: string }>(
    `SELECT g.tmdb_genre_id AS id, g.name
     FROM genres g
     JOIN film_genres fg ON fg.genre_id = g.id
     WHERE fg.film_id = ? AND g.tmdb_genre_id IS NOT NULL`,
    [filmId],
  );
}

export async function applyFilmDisplayPrefs<T extends TmdbMovie>(
  films: readonly T[],
  userId: number | null,
): Promise<T[]> {
  if (userId === null || films.length === 0) return [...films];
  const tmdbIds = films.map((f) => f.id);
  const rows = await queryMany<{
    tmdb_id: number;
    custom_poster_path: string | null;
    custom_backdrop_path: string | null;
  }>(
    `SELECT f.tmdb_id, p.custom_poster_path, p.custom_backdrop_path
     FROM user_title_display_prefs p
     JOIN films f ON f.id = p.film_id
     WHERE p.user_id = ? AND f.tmdb_id IN (?)`,
    [userId, tmdbIds],
  );
  const map = new Map(rows.map((r) => [r.tmdb_id, r]));
  return films.map((f) => {
    const override = map.get(f.id);
    if (!override) return f;
    return {
      ...f,
      poster_path: override.custom_poster_path ?? f.poster_path,
      backdrop_path: override.custom_backdrop_path ?? f.backdrop_path,
    };
  });
}

function toSearchResult(film: TmdbMovie, director: string | null): FilmSearchResult {
  return {
    tmdb_id: film.id,
    title: film.title,
    poster_path: film.poster_path,
    release_date: film.release_date || null,
    director,
  };
}

function toTrendingResult(film: TmdbMovie, director: string | null): FilmSearchResult {
  return {
    tmdb_id: film.id,
    title: film.title,
    poster_path: film.poster_path,
    backdrop_path: film.backdrop_path,
    overview: film.overview,
    release_date: film.release_date || null,
    tmdb_rating: film.vote_average ?? null,
    director,
  };
}

async function fetchFilmList(
  list: FilmListName,
  page: number,
): Promise<{ results: TmdbMovie[]; total_pages: number }> {
  switch (list) {
    case 'trending':
      return tmdbService.getTrendingFilms(page);
    case 'top-rated':
      return tmdbService.getTopRatedFilms(page);
    case 'now-playing':
      return { results: await tmdbService.getNewReleases(), total_pages: 1 };
  }
}

function resolveDirectors(films: readonly TmdbMovie[]): Promise<Array<string | null>> {
  return Promise.all(films.map((film) => getFilmDirectorName(film.id)));
}

async function loadFilmListPage({ list, page }: FilmListKey): Promise<FilmListPage> {
  const { results, total_pages } = await fetchFilmList(list, page);
  const [directors] = await Promise.all([
    list === 'now-playing' ? [] : resolveDirectors(results),
    upsertFilms(results),
  ]);
  return { films: results, directors, totalPages: total_pages };
}

export async function getTrendingFilms(
  page: number,
  userId: number | null = null,
): Promise<PaginatedFilmsResult> {
  const listPage = await filmListPages({ list: 'trending', page });
  const films = await applyFilmDisplayPrefs(listPage.films, userId);
  return {
    data: films.map((film, i) => toTrendingResult(film, listPage.directors[i] ?? null)),
    page,
    total_pages: listPage.totalPages,
  };
}

export async function getTopRatedFilms(
  page: number,
  userId: number | null = null,
): Promise<PaginatedFilmsResult> {
  const listPage = await filmListPages({ list: 'top-rated', page });
  const films = await applyFilmDisplayPrefs(listPage.films, userId);
  return {
    data: films.map((film, i) => toSearchResult(film, listPage.directors[i] ?? null)),
    page,
    total_pages: listPage.totalPages,
  };
}

export async function getNewReleases(userId: number | null = null): Promise<TmdbMovie[]> {
  const listPage = await filmListPages({ list: 'now-playing', page: 1 });
  return applyFilmDisplayPrefs(listPage.films, userId);
}

export async function searchFilms(
  searchQuery: string,
  page: number,
  userId: number | null = null,
): Promise<PaginatedFilmsResult> {
  const { results, total_pages } = await tmdbService.searchFilms(searchQuery, page);
  const [directors] = await Promise.all([resolveDirectors(results), upsertFilms(results)]);
  const films = await applyFilmDisplayPrefs(results, userId);
  return {
    data: films.map((film, i) => toSearchResult(film, directors[i] ?? null)),
    page,
    total_pages,
  };
}

// A film counts as cached only once a detail import gave it a runtime and
// credits; list endpoints write rows without either.
export async function getFilmById(tmdbId: number): Promise<FilmWithGenres> {
  const [cached] = await query<Film>(
    `SELECT id, tmdb_id, title, original_title, overview, tagline, poster_path,
            backdrop_path, release_date, runtime_min, original_language,
            tmdb_rating, tmdb_popularity, cached_at
     FROM films
     WHERE tmdb_id = ?
       AND cached_at > NOW() - INTERVAL 7 DAY
       AND runtime_min IS NOT NULL
       AND EXISTS (SELECT 1 FROM film_credits WHERE film_id = films.id)`,
    [tmdbId],
  );

  if (cached) {
    const genres = await loadGenresForFilm(cached.id);
    return { ...cached, genres };
  }
  return importFilm(tmdbId);
}

function importFilm(tmdbId: number): Promise<FilmWithGenres> {
  const running = filmImports.get(tmdbId);
  if (running) return running;
  const started = runFilmImport(tmdbId).finally(() => {
    filmImports.delete(tmdbId);
  });
  filmImports.set(tmdbId, started);
  return started;
}

async function runFilmImport(tmdbId: number): Promise<FilmWithGenres> {
  const [detail, credits] = await Promise.all([
    tmdbService.getFilmById(tmdbId),
    getTitleCredits('film', tmdbId),
  ]);

  const filmId = await withTransaction(async (tx) => {
    await upsertFilms([detail], tx);
    const [row] = await query<{ id: number }>(`SELECT id FROM films WHERE tmdb_id = ?`, [tmdbId], tx);
    if (!row) {
      throw new AppError('Film cache write failed unexpectedly', 500);
    }
    await replaceFilmGenres(row.id, detail.genres, tx);
    await replaceFilmCredits(row.id, credits, tx);
    return row.id;
  });

  return {
    id: filmId,
    tmdb_id: detail.id,
    title: detail.title,
    original_title: detail.original_title,
    overview: detail.overview,
    tagline: detail.tagline || null,
    poster_path: detail.poster_path,
    backdrop_path: detail.backdrop_path,
    release_date: detail.release_date || null,
    runtime_min: detail.runtime,
    original_language: detail.original_language,
    tmdb_rating: detail.vote_average,
    tmdb_popularity: detail.popularity,
    cached_at: new Date(),
    genres: detail.genres,
  };
}

async function replaceFilmGenres(
  filmId: number,
  genres: readonly TmdbGenre[],
  tx: Transaction,
): Promise<void> {
  await upsertGenres(genres, tx);
  await execute(`DELETE FROM film_genres WHERE film_id = ?`, [filmId], tx);
  if (genres.length === 0) return;
  await executeMany(
    `INSERT INTO film_genres (film_id, genre_id)
     SELECT ?, id FROM genres WHERE tmdb_genre_id IN (?)`,
    [filmId, genres.map((genre) => genre.id)],
    tx,
  );
}

async function replaceFilmCredits(
  filmId: number,
  credits: TitleCredits,
  tx: Transaction,
): Promise<void> {
  await execute(`DELETE FROM film_credits WHERE film_id = ?`, [filmId], tx);
  const rows = toCreditValues(filmId, credits);
  if (rows.length === 0) return;
  await executeMany(
    `INSERT INTO film_credits
       (film_id, person_tmdb_id, person_name, role, character_name,
        profile_path, popularity, cast_order)
     VALUES ?
     ON DUPLICATE KEY UPDATE id = id`,
    [rows],
    tx,
  );
}

export async function getFilmImages(tmdbId: number): Promise<FilmImagesResponse> {
  const images = await tmdbService.getFilmImages(tmdbId);
  return {
    titledBackdrops: images.backdrops.filter((img) => img.iso_639_1 === 'en'),
    cleanBackdrops: images.backdrops.filter((img) => img.iso_639_1 === null),
    posters: images.posters,
    logos: images.logos,
  };
}

export function getFilmCredits(tmdbId: number): Promise<TitleCredits> {
  return getTitleCredits('film', tmdbId);
}

export function getFilmTrailer(tmdbId: number): Promise<TrailerResult | null> {
  return getTitleTrailer('film', tmdbId, importFilm);
}

// ─── Detail enrichment ───────────────────────────────────────────────────────

/** Per-user enrichment fields layered on top of the base film cache. */
export interface FilmUserContext {
  is_logged: boolean;
  is_in_watchlist: boolean;
  /** ID of the watchlist row when is_in_watchlist is true, else null. */
  watchlist_id: number | null;
  is_liked: boolean;
  user_rating: number | null;
  user_log_count: number;
}

/** Custom display paths the authenticated user has saved for this title. */
export interface FilmDisplayPrefs {
  custom_poster_path: string | null;
  custom_backdrop_path: string | null;
}

/** Full film detail returned by GET /films/:tmdbId. */
export interface FilmDetailResponse extends FilmWithGenres {
  /** Director name resolved from cached film_credits. May be null when unknown. */
  director: string | null;
  /** Custom poster path saved by the authenticated user. Null when anonymous or unset. */
  custom_poster_path: string | null;
  /** Custom backdrop path saved by the authenticated user. Null when anonymous or unset. */
  custom_backdrop_path: string | null;
  is_logged: boolean;
  is_in_watchlist: boolean;
  /** ID of the watchlist row when is_in_watchlist is true, else null. */
  watchlist_id: number | null;
  is_liked: boolean;
  user_rating: number | null;
  user_log_count: number;
}

/**
 * Loads per-user context (logged/liked/watchlisted/rating) for a film.
 * Returns zeroed defaults when userId is null (anonymous request).
 * @param filmId - Internal films.id.
 * @param userId - Authenticated user ID, or null.
 * @returns A FilmUserContext object.
 */
async function loadFilmUserContext(
  filmId: number,
  userId: number | null,
): Promise<FilmUserContext> {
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
             WHERE user_id = ? AND film_id = ?
             ORDER BY created_at DESC LIMIT 1) AS latest_value
     FROM ratings
     WHERE user_id = ? AND film_id = ?`,
    [userId, filmId, userId, filmId],
  );

  const [watchlistRow] = await query<{ watchlist_id: number }>(
    `SELECT w.id AS watchlist_id
     FROM watchlist w
     WHERE w.user_id = ? AND w.film_id = ?
     LIMIT 1`,
    [userId, filmId],
  );

  const [likeRow] = await query<{ id: number }>(
    `SELECT id FROM title_likes WHERE user_id = ? AND film_id = ? LIMIT 1`,
    [userId, filmId],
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

/**
 * Loads the authenticated user's saved display prefs for a film.
 * Returns nulls when no prefs have been saved or when userId is null.
 * @param filmId - Internal films.id.
 * @param userId - Authenticated user ID, or null.
 * @returns A FilmDisplayPrefs object.
 */
async function loadFilmDisplayPrefs(
  filmId: number,
  userId: number | null,
): Promise<FilmDisplayPrefs> {
  if (userId === null) {
    return { custom_poster_path: null, custom_backdrop_path: null };
  }
  const [row] = await query<FilmDisplayPrefs>(
    `SELECT custom_poster_path, custom_backdrop_path
     FROM user_title_display_prefs
     WHERE user_id = ? AND film_id = ?
     LIMIT 1`,
    [userId, filmId],
  );
  return {
    custom_poster_path: row?.custom_poster_path ?? null,
    custom_backdrop_path: row?.custom_backdrop_path ?? null,
  };
}

/**
 * Loads the (first) director name for a film from the cached film_credits.
 * @param filmId - Internal films.id.
 * @returns The director name, or null when no director is cached.
 */
async function loadFilmDirector(filmId: number): Promise<string | null> {
  const [row] = await query<{ person_name: string }>(
    `SELECT person_name FROM film_credits
     WHERE film_id = ? AND role = 'director'
     ORDER BY popularity DESC, id ASC LIMIT 1`,
    [filmId],
  );
  return row?.person_name ?? null;
}

/**
 * Returns full film detail enriched with per-user context, display prefs,
 * and the director name. Calls getFilmById internally to ensure the local
 * cache (and film_credits) is hydrated.
 * @param tmdbId - The TMDB movie ID.
 * @param userId - Authenticated user ID, or null for anonymous requests.
 * @returns A FilmDetailResponse.
 */
export async function getFilmDetail(
  tmdbId: number,
  userId: number | null,
): Promise<FilmDetailResponse> {
  const base = await getFilmById(tmdbId);
  const [userCtx, displayPrefs, director] = await Promise.all([
    loadFilmUserContext(base.id, userId),
    loadFilmDisplayPrefs(base.id, userId),
    loadFilmDirector(base.id),
  ]);
  return {
    ...base,
    director,
    custom_poster_path: displayPrefs.custom_poster_path,
    custom_backdrop_path: displayPrefs.custom_backdrop_path,
    ...userCtx,
  };
}

// ─── Rating distribution ─────────────────────────────────────────────────────

/** A single bin in the app-wide rating distribution. */
export interface FilmDistributionBin {
  value: number;
  count: number;
}

/** Response shape for GET /films/:tmdbId/distribution. */
export interface FilmDistributionResponse {
  distribution: FilmDistributionBin[];
  /** App-wide average rating, excluding rewatches. Null when no ratings exist. */
  average: number | null;
}

/**
 * Returns the app-wide rating distribution for a film, plus the average.
 * Excludes rewatches so each user contributes at most one rating per bin.
 * @param tmdbId - The TMDB movie ID.
 * @returns A FilmDistributionResponse with bins and average.
 */
export async function getFilmRatingDistribution(
  tmdbId: number,
): Promise<FilmDistributionResponse> {
  const [film] = await query<{ id: number }>(
    `SELECT id FROM films WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!film) {
    return { distribution: [], average: null };
  }

  const [rows, [avgRow]] = await Promise.all([
    query<{ value: number | string; count: number | string }>(
      `SELECT value, COUNT(*) AS count
       FROM ratings
       WHERE film_id = ? AND is_rewatch = 0
       GROUP BY value
       ORDER BY value ASC`,
      [film.id],
    ),
    query<{ avg: number | string | null }>(
      `SELECT AVG(value) AS avg FROM ratings
       WHERE film_id = ? AND is_rewatch = 0`,
      [film.id],
    ),
  ]);

  return {
    distribution: rows.map((r) => ({
      value: Number(r.value),
      count: Number(r.count),
    })),
    average: avgRow?.avg !== null && avgRow?.avg !== undefined
      ? Number(avgRow.avg)
      : null,
  };
}

// ─── Watched by / Want to watch ──────────────────────────────────────────────

/** A single entry in the "watched by" list. */
export interface FilmWatchedByRow {
  user_id: number;
  username: string;
  avatar_url: string | null;
  rating: number | null;
  is_rewatch: boolean;
  has_review: boolean;
  review_id: number | null;
}

/** A single entry in the "want to watch" list. */
export interface FilmWatchlistedByRow {
  user_id: number;
  username: string;
  avatar_url: string | null;
}

const SOCIAL_LIMIT = 20;

/**
 * Returns up to 20 users who have logged this film. When userId is provided,
 * users that the requester follows appear first.
 * @param tmdbId - The TMDB movie ID.
 * @param userId - Authenticated user ID, or null for anonymous requests.
 * @returns An array of FilmWatchedByRow.
 */
export async function getFilmWatchedBy(
  tmdbId: number,
  userId: number | null,
): Promise<FilmWatchedByRow[]> {
  const [film] = await query<{ id: number }>(
    `SELECT id FROM films WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!film) return [];

  // is_friend = 1 when the row belongs to a user the requester follows.
  // The latest rating per user wins (ORDER BY created_at DESC, deduped via MAX).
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
        WHERE r2.film_id = ?
     ) r
     JOIN users u ON u.id = r.user_id
     LEFT JOIN reviews rv ON rv.rating_id = r.id
     LEFT JOIN follows f ON f.follower_id = ? AND f.following_id = u.id
     WHERE r.rn = 1
       AND (? IS NULL OR u.id != ?)
     ORDER BY is_friend DESC, r.created_at DESC, r.id DESC
     LIMIT ?`,
    [userId, film.id, userId, userId, userId, sqlInteger(SOCIAL_LIMIT)],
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

/**
 * Returns up to 20 users who have this film in their watchlist. When userId
 * is provided, users that the requester follows appear first.
 * @param tmdbId - The TMDB movie ID.
 * @param userId - Authenticated user ID, or null for anonymous requests.
 * @returns An array of FilmWatchlistedByRow.
 */
export async function getFilmWatchlistedBy(
  tmdbId: number,
  userId: number | null,
): Promise<FilmWatchlistedByRow[]> {
  const [film] = await query<{ id: number }>(
    `SELECT id FROM films WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!film) return [];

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
     WHERE w.film_id = ?
       AND (? IS NULL OR u.id != ?)
     ORDER BY is_friend DESC, w.added_at DESC
     LIMIT ?`,
    [userId, userId, film.id, userId, userId, sqlInteger(SOCIAL_LIMIT)],
  );

  return rows.map((r) => ({
    user_id: r.user_id,
    username: r.username,
    avatar_url: r.avatar_url,
  }));
}

// ─── My logs ─────────────────────────────────────────────────────────────────

/** A single rating row in the authenticated user's log history for a film. */
export interface FilmMyLogRow {
  id: number;
  value: number;
  watched_on: string | null;
  is_rewatch: boolean;
  review_id: number | null;
  created_at: Date;
}

/**
 * Returns all of the authenticated user's ratings for a film, including
 * rewatches, ordered by created_at DESC.
 * @param tmdbId - The TMDB movie ID.
 * @param userId - Authenticated user ID.
 * @returns An array of FilmMyLogRow.
 */
export async function getFilmMyLogs(
  tmdbId: number,
  userId: number,
): Promise<FilmMyLogRow[]> {
  const [film] = await query<{ id: number }>(
    `SELECT id FROM films WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!film) return [];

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
     WHERE r.user_id = ? AND r.film_id = ?
     ORDER BY r.created_at DESC`,
    [userId, film.id],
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

/**
 * Returns the authenticated user's saved display prefs for a film, or null
 * when none have been saved.
 * @param tmdbId - The TMDB movie ID.
 * @param userId - Authenticated user ID.
 * @returns A FilmDisplayPrefs object, or null when no row exists.
 */
export async function getFilmDisplayPrefs(
  tmdbId: number,
  userId: number,
): Promise<FilmDisplayPrefs | null> {
  const [film] = await query<{ id: number }>(
    `SELECT id FROM films WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!film) return null;
  const [row] = await query<FilmDisplayPrefs>(
    `SELECT custom_poster_path, custom_backdrop_path
     FROM user_title_display_prefs
     WHERE user_id = ? AND film_id = ? LIMIT 1`,
    [userId, film.id],
  );
  return row
    ? {
        custom_poster_path: row.custom_poster_path ?? null,
        custom_backdrop_path: row.custom_backdrop_path ?? null,
      }
    : null;
}

/**
 * Upserts the authenticated user's display prefs for a film. Either path may
 * be omitted (undefined) to leave the existing value untouched, or set to null
 * to clear it.
 * @param tmdbId - The TMDB movie ID.
 * @param userId - Authenticated user ID.
 * @param posterPath - New custom poster path, null to clear, undefined to leave alone.
 * @param backdropPath - New custom backdrop path, null to clear, undefined to leave alone.
 * @returns The saved FilmDisplayPrefs.
 */
export async function setFilmDisplayPrefs(
  tmdbId: number,
  userId: number,
  posterPath: string | null | undefined,
  backdropPath: string | null | undefined,
): Promise<FilmDisplayPrefs> {
  // getFilmById ensures the film row exists locally before we reference it.
  const base = await getFilmById(tmdbId);
  const filmId = base.id;

  // Read existing row so undefined params preserve current values.
  const [existing] = await query<FilmDisplayPrefs>(
    `SELECT custom_poster_path, custom_backdrop_path
     FROM user_title_display_prefs
     WHERE user_id = ? AND film_id = ? LIMIT 1`,
    [userId, filmId],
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
       (user_id, film_id, custom_poster_path, custom_backdrop_path)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       custom_poster_path   = VALUES(custom_poster_path),
       custom_backdrop_path = VALUES(custom_backdrop_path)`,
    [userId, filmId, nextPoster, nextBackdrop],
  );

  return {
    custom_poster_path: nextPoster,
    custom_backdrop_path: nextBackdrop,
  };
}

// ─── Likes ───────────────────────────────────────────────────────────────────

/**
 * Hearts a film for the authenticated user. Idempotent — re-liking a film
 * silently succeeds. Throws 404 if the film does not exist (after the local
 * cache hydration handled by getFilmById).
 * @param tmdbId - The TMDB movie ID.
 * @param userId - Authenticated user ID.
 */
export async function likeFilm(tmdbId: number, userId: number): Promise<void> {
  const base = await getFilmById(tmdbId);
  await execute(
    `INSERT IGNORE INTO title_likes (user_id, film_id) VALUES (?, ?)`,
    [userId, base.id],
  );
}

/**
 * Removes a heart on a film for the authenticated user. Idempotent — a
 * missing row is treated as success.
 * @param tmdbId - The TMDB movie ID.
 * @param userId - Authenticated user ID.
 */
export async function unlikeFilm(tmdbId: number, userId: number): Promise<void> {
  const [film] = await query<{ id: number }>(
    `SELECT id FROM films WHERE tmdb_id = ?`,
    [tmdbId],
  );
  if (!film) return;
  await execute(
    `DELETE FROM title_likes WHERE user_id = ? AND film_id = ?`,
    [userId, film.id],
  );
}
