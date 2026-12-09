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
import { findTitleBackdrop } from './title-images.service';
import { AppError } from '../utils/app-error';
import type { TmdbImage } from '../types/tmdb.types';
import type {
  UpdateMeInput,
  UpdateFavoritesInput,
  ProfileBannerInput,
} from '../validators/user.validators';

export type RatingFormat = 'stars' | 'numeric';

export interface ProfileBanner {
  media_type: 'film' | 'series';
  tmdb_id: number;
  file_path: string;
  source_width: number;
  source_height: number;
  crop: { x: number; y: number; w: number; h: number };
}

const PROFILE_BANNER_ASPECT = 390 / 350;

const CROP_EDGE_TOLERANCE = 1e-6;

const CROP_ASPECT_TOLERANCE = 0.01;

export interface UserProfilePayload {
  id: number;
  username: string;
  name: string;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  accent_color: string;
  profile_backdrop_tmdb_id: number | null;
  profile_backdrop_media_type: 'film' | 'series' | null;
  profile_backdrop_path: string | null;
  profile_banner: ProfileBanner | null;
  film_rating_format: RatingFormat;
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
  profile_backdrop_file_path: string | null;
  profile_backdrop_source_width: number | null;
  profile_backdrop_source_height: number | null;
  profile_backdrop_crop_x: string | null;
  profile_backdrop_crop_y: string | null;
  profile_backdrop_crop_w: string | null;
  profile_backdrop_crop_h: string | null;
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

function n(v: number | string | null | undefined): number {
  return Number(v ?? 0);
}

function toProfileBanner(row: BaseUserRow): ProfileBanner | null {
  if (
    row.profile_backdrop_file_path === null ||
    row.profile_backdrop_media_type === null ||
    row.profile_backdrop_tmdb_id === null ||
    row.profile_backdrop_source_width === null ||
    row.profile_backdrop_source_height === null
  ) {
    return null;
  }
  return {
    media_type: row.profile_backdrop_media_type,
    tmdb_id: row.profile_backdrop_tmdb_id,
    file_path: row.profile_backdrop_file_path,
    source_width: row.profile_backdrop_source_width,
    source_height: row.profile_backdrop_source_height,
    crop: {
      x: Number(row.profile_backdrop_crop_x),
      y: Number(row.profile_backdrop_crop_y),
      w: Number(row.profile_backdrop_crop_w),
      h: Number(row.profile_backdrop_crop_h),
    },
  };
}

async function ensureUserExists(userId: number): Promise<void> {
  const rows = await query<{ id: number }>(
    'SELECT id FROM users WHERE id = ? LIMIT 1',
    [userId],
  );
  if (rows.length === 0) throw new AppError('User not found', 404);
}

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
       u.profile_backdrop_file_path,
       u.profile_backdrop_source_width,
       u.profile_backdrop_source_height,
       u.profile_backdrop_crop_x,
       u.profile_backdrop_crop_y,
       u.profile_backdrop_crop_w,
       u.profile_backdrop_crop_h,
       COALESCE(u.profile_backdrop_file_path, f.backdrop_path, s.backdrop_path) AS profile_backdrop_path,
       COALESCE(p.film_rating_format, 'stars')     AS film_rating_format,
       COALESCE(p.series_rating_format, 'numeric') AS series_rating_format
     FROM users u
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
    profile_banner: toProfileBanner(base),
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

export async function updateUserProfile(
  userId: number,
  patch: UpdateMeInput,
): Promise<UserProfilePayload> {
  const userColumns = [patch.name, patch.bio, patch.location, patch.avatar_url, patch.accent_color];
  if (userColumns.some((value) => value !== undefined)) {
    await execute(
      `UPDATE users
          SET name         = IF(?, ?, name),
              bio          = IF(?, ?, bio),
              location     = IF(?, ?, location),
              avatar_url   = IF(?, ?, avatar_url),
              accent_color = IF(?, ?, accent_color)
        WHERE id = ?`,
      [
        ...assignIfSent(patch.name),
        ...assignIfSent(patch.bio),
        ...assignIfSent(patch.location),
        ...assignIfSent(patch.avatar_url),
        ...assignIfSent(patch.accent_color),
        userId,
      ],
    );
  }

  if (
    patch.film_rating_format !== undefined ||
    patch.series_rating_format !== undefined
  ) {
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

function assertCropInsideImage({ crop }: ProfileBannerInput): void {
  if (crop.x + crop.w > 1 + CROP_EDGE_TOLERANCE || crop.y + crop.h > 1 + CROP_EDGE_TOLERANCE) {
    throw new AppError('The crop must stay inside the image.', 400);
  }
}

async function requireTitleBackdrop({ media_type, tmdb_id, file_path }: ProfileBannerInput): Promise<TmdbImage> {
  const backdrop = await findTitleBackdrop(media_type, tmdb_id, file_path);
  if (backdrop === null) {
    throw new AppError("The backdrop must be one of this title's TMDB backdrops.", 400);
  }
  return backdrop;
}

function assertCropFitsBanner({ crop }: ProfileBannerInput, source: TmdbImage): void {
  const cropAspect = (crop.w * source.width) / (crop.h * source.height);
  if (Math.abs(cropAspect - PROFILE_BANNER_ASPECT) >= CROP_ASPECT_TOLERANCE) {
    throw new AppError('The crop must have the 390:350 shape of the profile banner.', 400);
  }
}

export async function setProfileBanner(
  userId: number,
  banner: ProfileBannerInput,
): Promise<UserProfilePayload> {
  assertCropInsideImage(banner);
  const source = await requireTitleBackdrop(banner);
  assertCropFitsBanner(banner, source);
  await execute(
    `UPDATE users
        SET profile_backdrop_media_type    = ?,
            profile_backdrop_tmdb_id       = ?,
            profile_backdrop_file_path     = ?,
            profile_backdrop_source_width  = ?,
            profile_backdrop_source_height = ?,
            profile_backdrop_crop_x        = ?,
            profile_backdrop_crop_y        = ?,
            profile_backdrop_crop_w        = ?,
            profile_backdrop_crop_h        = ?
      WHERE id = ?`,
    [
      banner.media_type,
      banner.tmdb_id,
      source.file_path,
      source.width,
      source.height,
      banner.crop.x,
      banner.crop.y,
      banner.crop.w,
      banner.crop.h,
      userId,
    ],
  );
  return getUserProfile(userId, userId);
}

export async function clearProfileBanner(userId: number): Promise<UserProfilePayload> {
  await execute(
    `UPDATE users
        SET profile_backdrop_media_type    = NULL,
            profile_backdrop_tmdb_id       = NULL,
            profile_backdrop_file_path     = NULL,
            profile_backdrop_source_width  = NULL,
            profile_backdrop_source_height = NULL,
            profile_backdrop_crop_x        = NULL,
            profile_backdrop_crop_y        = NULL,
            profile_backdrop_crop_w        = NULL,
            profile_backdrop_crop_h        = NULL
      WHERE id = ?`,
    [userId],
  );
  return getUserProfile(userId, userId);
}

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

export async function unfollowUser(
  followerId: number,
  followingId: number,
): Promise<void> {
  await execute(
    'DELETE FROM follows WHERE follower_id = ? AND following_id = ?',
    [followerId, followingId],
  );
}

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

export interface FriendActivityRow {
  id: number;
  user_id: number;
  username: string;
  avatar_url: string | null;
  rating: number;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  has_review: boolean;
  review_id: number | null;
  media_type: 'film' | 'series';
}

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

export interface DividesRow {
  id: number;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  media_type: 'film' | 'series';
  friend_count: number;
  worst_rating: number;
  best_rating: number;
  rating_spread: number;
  positive_percent: number;
  negative_percent: number;
  worst_username: string;
  worst_avatar_url: string | null;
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
