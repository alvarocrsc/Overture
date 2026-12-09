import {
  query,
  queryMany,
  execute,
  executeMany,
  sqlInteger,
  assignIfSent,
  withTransaction,
} from '../config/db';
import cloudinary from '../config/cloudinary';
import { AppError } from '../utils/app-error';
import type {
  UpdateMeInput,
  UpdateFavoritesInput,
} from '../validators/user.validators';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Which scale a user sees ratings in. Purely a display choice — every rating is
 * stored on the canonical 0.0-10.0 scale regardless.
 */
export type RatingFormat = 'stars' | 'numeric';

/** Public profile shape returned to the frontend. */
export interface UserProfilePayload {
  id: number;
  username: string;
  name: string;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  accent_color: string;
  profile_backdrop_tmdb_id: number | null;
  /** Which table the banner id points at; null for a row set before it existed. */
  profile_backdrop_media_type: 'film' | 'series' | null;
  profile_backdrop_path: string | null;
  /** Which scale this user sees film ratings in. */
  film_rating_format: RatingFormat;
  /** Which scale this user sees series (and episode) ratings in. */
  series_rating_format: RatingFormat;
  followers_count: number;
  following_count: number;
  films_count: number;
  series_count: number;
  watchlist_count: number;
  reviews_count: number;
  lists_count: number;
  diary_count: number;
  diary_this_year: number;
  films_this_year: number;
  series_this_year: number;
  is_following?: boolean;
}

export interface UserFavoritePayload {
  position: 1 | 2 | 3 | 4;
  film_id: number | null;
  series_id: number | null;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  media_type: 'film' | 'series';
}

export interface PublicUser {
  id: number;
  username: string;
  name: string | null;
  avatar_url: string | null;
}

interface BaseUserRow {
  id: number;
  username: string;
  name: string | null;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  accent_color: string;
  profile_backdrop_tmdb_id: number | null;
  profile_backdrop_media_type: 'film' | 'series' | null;
  profile_backdrop_path: string | null;
  film_rating_format: RatingFormat;
  series_rating_format: RatingFormat;
}

interface CountRow {
  c: number | string;
}

interface FavoriteRow {
  position: number;
  film_id: number | null;
  series_id: number | null;
  film_tmdb_id: number | null;
  film_title: string | null;
  film_poster: string | null;
  series_tmdb_id: number | null;
  series_title: string | null;
  series_poster: string | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function n(v: number | string | null | undefined): number {
  return Number(v ?? 0);
}

async function ensureUserExists(userId: number): Promise<void> {
  const rows = await query<{ id: number }>(
    'SELECT id FROM users WHERE id = ? LIMIT 1',
    [userId],
  );
  if (rows.length === 0) throw new AppError('User not found', 404);
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

/**
 * Returns a user's public profile with aggregated counts.
 * Joins both films and series on `users.profile_backdrop_tmdb_id` to surface
 * the chosen banner backdrop path.
 *
 * @param userId - Profile owner id.
 * @param viewerId - Authenticated viewer id, or null for anonymous.
 * @returns The user's profile payload.
 */
export async function getUserProfile(
  userId: number,
  viewerId: number | null,
): Promise<UserProfilePayload> {
  const [base] = await query<BaseUserRow>(
    `SELECT
       u.id,
       u.username,
       u.name,
       u.avatar_url,
       u.bio,
       u.location,
       u.accent_color,
       u.profile_backdrop_tmdb_id,
       u.profile_backdrop_media_type,
       COALESCE(f.backdrop_path, s.backdrop_path) AS profile_backdrop_path,
       -- A preferences row only exists once onboarding has written one, so the
       -- column defaults are applied here rather than assumed present.
       COALESCE(p.film_rating_format, 'stars')     AS film_rating_format,
       COALESCE(p.series_rating_format, 'numeric') AS series_rating_format
     FROM users u
     -- The media type disambiguates the id, which TMDB assigns independently
     -- per type. Rows predating that column carry NULL and fall back to the
     -- old film-first COALESCE, so no backfill is required.
     LEFT JOIN films  f ON f.tmdb_id = u.profile_backdrop_tmdb_id
                       AND (u.profile_backdrop_media_type = 'film'
                            OR u.profile_backdrop_media_type IS NULL)
     LEFT JOIN series s ON s.tmdb_id = u.profile_backdrop_tmdb_id
                       AND (u.profile_backdrop_media_type = 'series'
                            OR u.profile_backdrop_media_type IS NULL)
     LEFT JOIN user_preferences p ON p.user_id = u.id
     WHERE u.id = ?
     LIMIT 1`,
    [userId],
  );

  if (!base) throw new AppError('User not found', 404);

  const [
    [followers],
    [following],
    [films],
    [series],
    [watchlistCount],
    [reviewsCount],
    [listsCount],
    [diaryCount],
    [diaryThisYear],
    [filmsThisYear],
    [seriesThisYear],
  ] = await Promise.all([
    query<CountRow>('SELECT COUNT(*) AS c FROM follows WHERE following_id = ?', [userId]),
    query<CountRow>('SELECT COUNT(*) AS c FROM follows WHERE follower_id = ?', [userId]),
    // Distinct titles: a rewatch (another log of the same film/series) must not
    // bump these card counts.
    query<CountRow>('SELECT COUNT(DISTINCT film_id) AS c FROM ratings WHERE user_id = ? AND film_id IS NOT NULL', [userId]),
    query<CountRow>('SELECT COUNT(DISTINCT series_id) AS c FROM ratings WHERE user_id = ? AND series_id IS NOT NULL', [userId]),
    query<CountRow>('SELECT COUNT(*) AS c FROM watchlist WHERE user_id = ?', [userId]),
    query<CountRow>('SELECT COUNT(*) AS c FROM reviews WHERE user_id = ?', [userId]),
    query<CountRow>('SELECT COUNT(*) AS c FROM lists WHERE user_id = ?', [userId]),
    query<CountRow>('SELECT COUNT(*) AS c FROM ratings WHERE user_id = ?', [userId]),
    query<CountRow>(
      `SELECT COUNT(*) AS c FROM ratings
       WHERE user_id = ? AND watched_on IS NOT NULL AND YEAR(watched_on) = YEAR(CURDATE())`,
      [userId],
    ),
    query<CountRow>(
      `SELECT COUNT(DISTINCT film_id) AS c FROM ratings
       WHERE user_id = ? AND film_id IS NOT NULL
         AND watched_on IS NOT NULL AND YEAR(watched_on) = YEAR(CURDATE())`,
      [userId],
    ),
    query<CountRow>(
      `SELECT COUNT(DISTINCT series_id) AS c FROM ratings
       WHERE user_id = ? AND series_id IS NOT NULL
         AND watched_on IS NOT NULL AND YEAR(watched_on) = YEAR(CURDATE())`,
      [userId],
    ),
  ]);

  let isFollowing: boolean | undefined;
  if (viewerId != null && viewerId !== userId) {
    const rows = await query<{ c: number }>(
      'SELECT 1 AS c FROM follows WHERE follower_id = ? AND following_id = ? LIMIT 1',
      [viewerId, userId],
    );
    isFollowing = rows.length > 0;
  }

  const payload: UserProfilePayload = {
    id: base.id,
    username: base.username,
    name: base.name ?? base.username,
    avatar_url: base.avatar_url,
    bio: base.bio,
    location: base.location,
    accent_color: base.accent_color,
    profile_backdrop_tmdb_id: base.profile_backdrop_tmdb_id,
    profile_backdrop_media_type: base.profile_backdrop_media_type,
    profile_backdrop_path: base.profile_backdrop_path,
    film_rating_format: base.film_rating_format,
    series_rating_format: base.series_rating_format,
    followers_count: n(followers?.c),
    following_count: n(following?.c),
    films_count: n(films?.c),
    series_count: n(series?.c),
    watchlist_count: n(watchlistCount?.c),
    reviews_count: n(reviewsCount?.c),
    lists_count: n(listsCount?.c),
    diary_count: n(diaryCount?.c),
    diary_this_year: n(diaryThisYear?.c),
    films_this_year: n(filmsThisYear?.c),
    series_this_year: n(seriesThisYear?.c),
  };

  if (isFollowing !== undefined) payload.is_following = isFollowing;

  return payload;
}

/**
 * Patches the authenticated user's editable profile fields. Only fields
 * present in `patch` are updated.
 * @param userId - The user being updated.
 * @param patch - Validated subset of editable fields.
 */
export async function updateUserProfile(
  userId: number,
  patch: UpdateMeInput,
): Promise<UserProfilePayload> {
  const assignsBackdropMediaType =
    patch.profile_backdrop_media_type !== undefined || patch.profile_backdrop_tmdb_id === null;
  const userColumns = [
    patch.name,
    patch.bio,
    patch.location,
    patch.avatar_url,
    patch.accent_color,
    patch.profile_backdrop_tmdb_id,
    patch.profile_backdrop_media_type,
  ];
  if (userColumns.some((value) => value !== undefined)) {
    await execute(
      `UPDATE users
          SET name                        = IF(?, ?, name),
              bio                         = IF(?, ?, bio),
              location                    = IF(?, ?, location),
              avatar_url                  = IF(?, ?, avatar_url),
              accent_color                = IF(?, ?, accent_color),
              profile_backdrop_tmdb_id    = IF(?, ?, profile_backdrop_tmdb_id),
              profile_backdrop_media_type = IF(?, ?, profile_backdrop_media_type)
        WHERE id = ?`,
      [
        ...assignIfSent(patch.name),
        ...assignIfSent(patch.bio),
        ...assignIfSent(patch.location),
        ...assignIfSent(patch.avatar_url),
        ...assignIfSent(patch.accent_color),
        ...assignIfSent(patch.profile_backdrop_tmdb_id),
        assignsBackdropMediaType,
        patch.profile_backdrop_media_type ?? null,
        userId,
      ],
    );
  }

  // The rating formats live on user_preferences rather than users, and the row
  // may not exist yet, so this upserts instead of updating.
  if (
    patch.film_rating_format !== undefined ||
    patch.series_rating_format !== undefined
  ) {
    // The bound params are repeated in the UPDATE clause rather than read back
    // via VALUES(): the INSERT list substitutes a default for an omitted
    // format, so VALUES() is never NULL and updating one format would silently
    // reset the other.
    await execute(
      `INSERT INTO user_preferences (user_id, film_rating_format, series_rating_format)
       VALUES (?, COALESCE(?, 'stars'), COALESCE(?, 'numeric'))
       ON DUPLICATE KEY UPDATE
         film_rating_format   = COALESCE(?, film_rating_format),
         series_rating_format = COALESCE(?, series_rating_format)`,
      [
        userId,
        patch.film_rating_format ?? null,
        patch.series_rating_format ?? null,
        patch.film_rating_format ?? null,
        patch.series_rating_format ?? null,
      ],
    );
  }

  return getUserProfile(userId, userId);
}

// ---------------------------------------------------------------------------
// Favorites
// ---------------------------------------------------------------------------

/**
 * Returns the user's pinned 4 favorites with title and poster info.
 * Always returns 0–4 rows ordered by position.
 */
export async function getUserFavorites(
  userId: number,
): Promise<UserFavoritePayload[]> {
  const rows = await query<FavoriteRow>(
    `SELECT
       uf.position,
       uf.film_id,
       uf.series_id,
       f.tmdb_id    AS film_tmdb_id,
       f.title      AS film_title,
       COALESCE(pf.custom_poster_path, f.poster_path) AS film_poster,
       s.tmdb_id    AS series_tmdb_id,
       s.title      AS series_title,
       COALESCE(ps.custom_poster_path, s.poster_path) AS series_poster
     FROM user_favorites uf
     LEFT JOIN films  f ON f.id = uf.film_id
     LEFT JOIN series s ON s.id = uf.series_id
     LEFT JOIN user_title_display_prefs pf
       ON pf.user_id = uf.user_id AND pf.film_id   = f.id
     LEFT JOIN user_title_display_prefs ps
       ON ps.user_id = uf.user_id AND ps.series_id = s.id
     WHERE uf.user_id = ?
     ORDER BY uf.position ASC`,
    [userId],
  );

  const out: UserFavoritePayload[] = [];
  for (const r of rows) {
    if (r.film_id != null && r.film_tmdb_id != null && r.film_title != null) {
      out.push({
        position: r.position as 1 | 2 | 3 | 4,
        film_id: r.film_id,
        series_id: null,
        tmdb_id: r.film_tmdb_id,
        title: r.film_title,
        poster_path: r.film_poster,
        media_type: 'film',
      });
    } else if (
      r.series_id != null &&
      r.series_tmdb_id != null &&
      r.series_title != null
    ) {
      out.push({
        position: r.position as 1 | 2 | 3 | 4,
        film_id: null,
        series_id: r.series_id,
        tmdb_id: r.series_tmdb_id,
        title: r.series_title,
        poster_path: r.series_poster,
        media_type: 'series',
      });
    }
  }
  return out;
}

/**
 * Replaces the user's favorites with the provided set. Items are matched
 * to local `films`/`series` rows by tmdb_id; unknown tmdb ids are skipped.
 */
export async function updateUserFavorites(
  userId: number,
  input: UpdateFavoritesInput,
): Promise<UserFavoritePayload[]> {
  const tmdbIdsOf = (mediaType: 'film' | 'series'): number[] =>
    input.items.filter((item) => item.media_type === mediaType).map((item) => item.tmdb_id);
  const filmTmdbIds = tmdbIdsOf('film');
  const seriesTmdbIds = tmdbIdsOf('series');

  const [films, series] = await Promise.all([
    filmTmdbIds.length === 0
      ? []
      : queryMany<{ id: number; tmdb_id: number }>(
          'SELECT id, tmdb_id FROM films WHERE tmdb_id IN (?)',
          [filmTmdbIds],
        ),
    seriesTmdbIds.length === 0
      ? []
      : queryMany<{ id: number; tmdb_id: number }>(
          'SELECT id, tmdb_id FROM series WHERE tmdb_id IN (?)',
          [seriesTmdbIds],
        ),
  ]);
  const filmIds = new Map(films.map((row) => [row.tmdb_id, row.id]));
  const seriesIds = new Map(series.map((row) => [row.tmdb_id, row.id]));

  const rows = input.items.flatMap((item) => {
    if (item.media_type === 'film') {
      const filmId = filmIds.get(item.tmdb_id);
      return filmId === undefined ? [] : [[userId, filmId, null, item.position]];
    }
    const seriesId = seriesIds.get(item.tmdb_id);
    return seriesId === undefined ? [] : [[userId, null, seriesId, item.position]];
  });

  await withTransaction(async (tx) => {
    await execute('DELETE FROM user_favorites WHERE user_id = ?', [userId], tx);
    if (rows.length === 0) return;
    await executeMany(
      'INSERT INTO user_favorites (user_id, film_id, series_id, position) VALUES ?',
      [rows],
      tx,
    );
  });

  return getUserFavorites(userId);
}

// ---------------------------------------------------------------------------
// Follows
// ---------------------------------------------------------------------------

/**
 * Creates a follow edge. Idempotent — duplicate follows are ignored.
 * @throws 400 when self-follow attempted, 404 when target does not exist.
 */
export async function followUser(
  followerId: number,
  followingId: number,
): Promise<void> {
  if (followerId === followingId) {
    throw new AppError('You cannot follow yourself', 400);
  }
  await ensureUserExists(followingId);
  await execute(
    'INSERT IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)',
    [followerId, followingId],
  );
}

/**
 * Removes a follow edge if it exists.
 */
export async function unfollowUser(
  followerId: number,
  followingId: number,
): Promise<void> {
  await execute(
    'DELETE FROM follows WHERE follower_id = ? AND following_id = ?',
    [followerId, followingId],
  );
}

/**
 * Returns the users following the given user.
 */
export async function getFollowers(userId: number): Promise<PublicUser[]> {
  await ensureUserExists(userId);
  return query<PublicUser>(
    `SELECT u.id, u.username, u.name, u.avatar_url
     FROM follows fl
     JOIN users u ON u.id = fl.follower_id
     WHERE fl.following_id = ?
     ORDER BY fl.created_at DESC`,
    [userId],
  );
}

/**
 * Returns the users the given user is following.
 */
export async function getFollowing(userId: number): Promise<PublicUser[]> {
  await ensureUserExists(userId);
  return query<PublicUser>(
    `SELECT u.id, u.username, u.name, u.avatar_url
     FROM follows fl
     JOIN users u ON u.id = fl.following_id
     WHERE fl.follower_id = ?
     ORDER BY fl.created_at DESC`,
    [userId],
  );
}

/** A single row in the Home → Friends' Activity carousel. */
export interface FriendActivityRow {
  /** Rating id, used as a stable key in the frontend list. */
  id: number;
  /** Internal user id of the friend. */
  user_id: number;
  username: string;
  avatar_url: string | null;
  /** Friend's star rating (0.5–5). */
  rating: number;
  /** TMDB id of the film or series. */
  tmdb_id: number;
  title: string;
  /** Poster honours the FRIEND's custom override (their take, their poster). */
  poster_path: string | null;
  /** True when the rating has an attached review. */
  has_review: boolean;
  /** ID of the attached review, or null when no review exists. */
  review_id: number | null;
  /** Discriminator used by the frontend to route taps to /film/ vs /series/. */
  media_type: 'film' | 'series';
}

/**
 * Returns the latest rating per followed user for the given media type.
 * Designed to power the Home → Friends' Activity carousel. Each followed
 * user contributes at most one row (their most recent watched_on, breaking
 * ties on created_at) and rows where the title joined to NULL are excluded.
 *
 * @param viewerId - The currently authenticated user.
 * @param type - 'film' to return film ratings only, 'series' for series only.
 * @param limit - Maximum number of rows to return. Defaults to 20.
 */
interface FriendActivitySqlRow {
  id: number;
  user_id: number;
  username: string;
  avatar_url: string | null;
  value: number;
  tmdb_id: number | null;
  title: string | null;
  poster_path: string | null;
  review_id: number | null;
}

type ResolvedFriendActivitySqlRow = FriendActivitySqlRow & { tmdb_id: number; title: string };

function hasResolvedTitle(row: FriendActivitySqlRow): row is ResolvedFriendActivitySqlRow {
  return row.tmdb_id !== null && row.title !== null;
}

function fetchFriendFilmActivity(viewerId: number, limit: number): Promise<FriendActivitySqlRow[]> {
  return query<FriendActivitySqlRow>(
    `SELECT
       r.id,
       u.id          AS user_id,
       u.username,
       u.avatar_url,
       r.value,
       f.tmdb_id     AS tmdb_id,
       f.title       AS title,
       COALESCE(p.custom_poster_path, f.poster_path) AS poster_path,
       rev.id        AS review_id
     FROM follows fl
     JOIN users u ON u.id = fl.following_id
     JOIN ratings r
       ON r.id = (
         SELECT r2.id
         FROM ratings r2
         WHERE r2.user_id = fl.following_id
           AND r2.film_id IS NOT NULL
         ORDER BY r2.watched_on DESC, r2.created_at DESC
         LIMIT 1
       )
     LEFT JOIN films f ON f.id = r.film_id
     LEFT JOIN user_title_display_prefs p
       ON p.user_id = u.id
       AND p.film_id = f.id
     LEFT JOIN reviews rev ON rev.rating_id = r.id
     WHERE fl.follower_id = ?
       AND r.film_id IS NOT NULL
     ORDER BY r.watched_on DESC, r.created_at DESC
     LIMIT ?`,
    [viewerId, sqlInteger(limit)],
  );
}

function fetchFriendSeriesActivity(viewerId: number, limit: number): Promise<FriendActivitySqlRow[]> {
  return query<FriendActivitySqlRow>(
    `SELECT
       r.id,
       u.id          AS user_id,
       u.username,
       u.avatar_url,
       r.value,
       s.tmdb_id     AS tmdb_id,
       s.title       AS title,
       COALESCE(p.custom_poster_path, s.poster_path) AS poster_path,
       rev.id        AS review_id
     FROM follows fl
     JOIN users u ON u.id = fl.following_id
     JOIN ratings r
       ON r.id = (
         SELECT r2.id
         FROM ratings r2
         WHERE r2.user_id = fl.following_id
           AND r2.series_id IS NOT NULL
         ORDER BY r2.watched_on DESC, r2.created_at DESC
         LIMIT 1
       )
     LEFT JOIN series s ON s.id = r.series_id
     LEFT JOIN user_title_display_prefs p
       ON p.user_id = u.id
       AND p.series_id = s.id
     LEFT JOIN reviews rev ON rev.rating_id = r.id
     WHERE fl.follower_id = ?
       AND r.series_id IS NOT NULL
     ORDER BY r.watched_on DESC, r.created_at DESC
     LIMIT ?`,
    [viewerId, sqlInteger(limit)],
  );
}

export async function getFriendsActivity(
  viewerId: number,
  type: 'film' | 'series',
  limit = 20,
): Promise<FriendActivityRow[]> {
  const clampedLimit = Math.min(Math.max(limit, 1), 50);
  const rows =
    type === 'film'
      ? await fetchFriendFilmActivity(viewerId, clampedLimit)
      : await fetchFriendSeriesActivity(viewerId, clampedLimit);

  return rows.filter(hasResolvedTitle).map<FriendActivityRow>((r) => ({
    id: r.id,
    user_id: r.user_id,
    username: r.username,
    avatar_url: r.avatar_url,
    rating: Number(r.value),
    tmdb_id: r.tmdb_id,
    title: r.title,
    poster_path: r.poster_path,
    has_review: r.review_id !== null,
    review_id: r.review_id,
    media_type: type,
  }));
}

// ---------------------------------------------------------------------------
// Divides your friends
// ---------------------------------------------------------------------------

/** A single row in the Home → Divides Your Friends carousel. */
export interface DividesRow {
  /** Film or series id used as a stable key in the frontend list. */
  id: number;
  /** TMDB id of the film or series. */
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  /** Discriminator used by the frontend. */
  media_type: 'film' | 'series';
  /** Number of followed users who rated it. */
  friend_count: number;
  /** Lowest star rating given by a followed user. */
  worst_rating: number;
  /** Highest star rating given by a followed user. */
  best_rating: number;
  /** best_rating - worst_rating. */
  rating_spread: number;
  positive_percent: number;
  negative_percent: number;
  /** Username of the followed user who gave the lowest rating. */
  worst_username: string;
  worst_avatar_url: string | null;
  /** Username of the followed user who gave the highest rating. */
  best_username: string;
  best_avatar_url: string | null;
}

interface DividesAggregateRow {
  content_id: number;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  friend_count: number;
  worst_rating: string;
  best_rating: string;
  positive_count: number;
  negative_count: number;
}

interface DividesExtremeRaterRow {
  content_id: number;
  value: string;
  username: string;
  avatar_url: string | null;
  best_rank: number;
  worst_rank: number;
}

const DIVIDES_POSITIVE_MIN_RATING = 7;
const DIVIDES_NEGATIVE_MAX_RATING = 5;
const DIVIDES_MIN_RATING_SPREAD = 3;

function fetchFilmDivides(viewerId: number, limit: number): Promise<DividesAggregateRow[]> {
  return query<DividesAggregateRow>(
    `SELECT
       c.id                                                  AS content_id,
       c.tmdb_id,
       c.title,
       c.poster_path,
       COUNT(DISTINCT r.user_id)                             AS friend_count,
       MIN(r.value)                                          AS worst_rating,
       MAX(r.value)                                          AS best_rating,
       SUM(CASE WHEN r.value >= ? THEN 1 ELSE 0 END)         AS positive_count,
       SUM(CASE WHEN r.value <= ? THEN 1 ELSE 0 END)         AS negative_count
     FROM ratings r
     JOIN films c ON c.id = r.film_id
     WHERE r.film_id IS NOT NULL
       AND r.user_id IN (
         SELECT following_id FROM follows WHERE follower_id = ?
       )
     GROUP BY c.id, c.tmdb_id, c.title, c.poster_path
     HAVING friend_count >= 2 AND (MAX(r.value) - MIN(r.value)) >= ?
     ORDER BY (MAX(r.value) - MIN(r.value)) DESC, friend_count DESC
     LIMIT ?`,
    [
      DIVIDES_POSITIVE_MIN_RATING,
      DIVIDES_NEGATIVE_MAX_RATING,
      viewerId,
      DIVIDES_MIN_RATING_SPREAD,
      sqlInteger(limit),
    ],
  );
}

function fetchSeriesDivides(viewerId: number, limit: number): Promise<DividesAggregateRow[]> {
  return query<DividesAggregateRow>(
    `SELECT
       c.id                                                  AS content_id,
       c.tmdb_id,
       c.title,
       c.poster_path,
       COUNT(DISTINCT r.user_id)                             AS friend_count,
       MIN(r.value)                                          AS worst_rating,
       MAX(r.value)                                          AS best_rating,
       SUM(CASE WHEN r.value >= ? THEN 1 ELSE 0 END)         AS positive_count,
       SUM(CASE WHEN r.value <= ? THEN 1 ELSE 0 END)         AS negative_count
     FROM ratings r
     JOIN series c ON c.id = r.series_id
     WHERE r.series_id IS NOT NULL
       AND r.user_id IN (
         SELECT following_id FROM follows WHERE follower_id = ?
       )
     GROUP BY c.id, c.tmdb_id, c.title, c.poster_path
     HAVING friend_count >= 2 AND (MAX(r.value) - MIN(r.value)) >= ?
     ORDER BY (MAX(r.value) - MIN(r.value)) DESC, friend_count DESC
     LIMIT ?`,
    [
      DIVIDES_POSITIVE_MIN_RATING,
      DIVIDES_NEGATIVE_MAX_RATING,
      viewerId,
      DIVIDES_MIN_RATING_SPREAD,
      sqlInteger(limit),
    ],
  );
}

function fetchFilmExtremeRaters(viewerId: number, filmIds: number[]): Promise<DividesExtremeRaterRow[]> {
  return queryMany<DividesExtremeRaterRow>(
    `SELECT content_id, value, username, avatar_url, best_rank, worst_rank
     FROM (
       SELECT
         r.film_id AS content_id,
         r.value,
         u.username,
         u.avatar_url,
         ROW_NUMBER() OVER (PARTITION BY r.film_id ORDER BY r.value DESC, r.created_at DESC) AS best_rank,
         ROW_NUMBER() OVER (PARTITION BY r.film_id ORDER BY r.value ASC, r.created_at DESC) AS worst_rank
       FROM ratings r
       JOIN users u ON u.id = r.user_id
       WHERE r.film_id IN (?)
         AND r.user_id IN (
           SELECT following_id FROM follows WHERE follower_id = ?
         )
     ) ranked
     WHERE best_rank = 1 OR worst_rank = 1`,
    [filmIds, viewerId],
  );
}

function fetchSeriesExtremeRaters(viewerId: number, seriesIds: number[]): Promise<DividesExtremeRaterRow[]> {
  return queryMany<DividesExtremeRaterRow>(
    `SELECT content_id, value, username, avatar_url, best_rank, worst_rank
     FROM (
       SELECT
         r.series_id AS content_id,
         r.value,
         u.username,
         u.avatar_url,
         ROW_NUMBER() OVER (PARTITION BY r.series_id ORDER BY r.value DESC, r.created_at DESC) AS best_rank,
         ROW_NUMBER() OVER (PARTITION BY r.series_id ORDER BY r.value ASC, r.created_at DESC) AS worst_rank
       FROM ratings r
       JOIN users u ON u.id = r.user_id
       WHERE r.series_id IN (?)
         AND r.user_id IN (
           SELECT following_id FROM follows WHERE follower_id = ?
         )
     ) ranked
     WHERE best_rank = 1 OR worst_rank = 1`,
    [seriesIds, viewerId],
  );
}

/**
 * Returns films or series whose ratings have the highest spread among the
 * viewer's followed users. Powers the Home → Divides Your Friends carousel.
 *
 * @param viewerId The currently authenticated user.
 * @param type     'film' for film ratings, 'series' for series ratings.
 * @param limit    Maximum number of rows to return. Defaults to 10.
 */
export async function getDividesYourFriends(
  viewerId: number,
  type: 'film' | 'series',
  limit = 10,
): Promise<DividesRow[]> {
  const clampedLimit = Math.min(Math.max(limit, 1), 20);
  const aggregateRows =
    type === 'film'
      ? await fetchFilmDivides(viewerId, clampedLimit)
      : await fetchSeriesDivides(viewerId, clampedLimit);

  if (aggregateRows.length === 0) return [];

  const contentIds = aggregateRows.map((r) => r.content_id);
  const extremeRaters =
    type === 'film'
      ? await fetchFilmExtremeRaters(viewerId, contentIds)
      : await fetchSeriesExtremeRaters(viewerId, contentIds);

  const bestByContentId = new Map<number, DividesExtremeRaterRow>();
  const worstByContentId = new Map<number, DividesExtremeRaterRow>();
  for (const row of extremeRaters) {
    if (Number(row.best_rank) === 1) bestByContentId.set(row.content_id, row);
    if (Number(row.worst_rank) === 1) worstByContentId.set(row.content_id, row);
  }

  return aggregateRows.map<DividesRow>((r) => {
    const best = bestByContentId.get(r.content_id);
    const worst = worstByContentId.get(r.content_id);
    const bestVal = Number(r.best_rating);
    const worstVal = Number(r.worst_rating);
    const friendCount = Number(r.friend_count);
    return {
      id: r.content_id,
      tmdb_id: r.tmdb_id,
      title: r.title,
      poster_path: r.poster_path,
      media_type: type,
      friend_count: friendCount,
      worst_rating: worstVal,
      best_rating: bestVal,
      rating_spread: Number((bestVal - worstVal).toFixed(2)),
      positive_percent:
        friendCount > 0 ? Number(r.positive_count) / friendCount : 0,
      negative_percent:
        friendCount > 0 ? Number(r.negative_count) / friendCount : 0,
      worst_username: worst?.username ?? '',
      worst_avatar_url: worst?.avatar_url ?? null,
      best_username: best?.username ?? '',
      best_avatar_url: best?.avatar_url ?? null,
    };
  });
}

// ---------------------------------------------------------------------------
// Avatar upload
// ---------------------------------------------------------------------------

/**
 * Uploads an image buffer to Cloudinary under the `overture/avatars` folder
 * and saves the resulting public URL on the user's `avatar_url` column.
 *
 * The Cloudinary public id is `user_<userId>` with `overwrite: true`, so
 * each user only ever has one avatar asset on Cloudinary regardless of how
 * many times they replace it.
 *
 * @param userId   The authenticated user's id.
 * @param buffer   The raw image bytes from multer's memory storage.
 * @param mimetype The MIME type of the uploaded file (jpeg/png/webp).
 * @returns        The new public Cloudinary `secure_url`.
 */
export async function uploadAvatar(
  userId: number,
  buffer: Buffer,
  mimetype: string,
): Promise<string> {
  await ensureUserExists(userId);

  const dataUri = `data:${mimetype};base64,${buffer.toString('base64')}`;

  const result = await cloudinary.uploader.upload(dataUri, {
    folder: 'overture/avatars',
    public_id: `user_${userId}`,
    overwrite: true,
    transformation: [
      { width: 400, height: 400, crop: 'fill', gravity: 'face' },
      { quality: 'auto', fetch_format: 'auto' },
    ],
  });

  await execute('UPDATE users SET avatar_url = ? WHERE id = ?', [
    result.secure_url,
    userId,
  ]);

  return result.secure_url;
}
