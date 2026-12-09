import { query, queryMany, execute, assignIfSent } from '../config/db';
import { AppError } from '../utils/app-error';
import type { Review } from '../models/review.model';
import type { UpdateReviewInput, CreateCommentInput } from '../validators/review.validators';

export interface LogEntryDetail {
  id: number | null;
  rating_id: number;
  user_id: number;
  username: string;
  avatar_url: string | null;
  value: number;
  body: string;
  contains_spoilers: boolean;
  liked_title: boolean;
  likes_count: number;
  created_at: Date;
  updated_at: Date;
  watched_on: string | null;
  is_rewatch: boolean;
  is_liked: boolean;
  film_tmdb_id: number | null;
  film_title: string | null;
  film_poster: string | null;
  film_backdrop_path: string | null;
  film_year: string | null;
  film_director: string | null;
  series_tmdb_id: number | null;
  series_title: string | null;
  series_poster: string | null;
  series_backdrop_path: string | null;
  series_year: string | null;
  series_creator: string | null;
  backdrops: { url: string; position: number }[];
}

interface BackdropRow {
  url: string;
  position: number;
}

interface EntryBaseRow {
  id: number | null;
  rating_id: number;
  body: string | null;
  contains_spoilers: boolean | null;
  liked_title: boolean | null;
  likes_count: number | null;
  created_at: Date;
  updated_at: Date;
  value: number;
  watched_on: string | null;
  is_rewatch: boolean;
  user_id: number;
  username: string;
  avatar_url: string | null;
  film_tmdb_id: number | null;
  film_title: string | null;
  film_poster: string | null;
  film_backdrop_path: string | null;
  film_year: string | null;
  film_director: string | null;
  series_tmdb_id: number | null;
  series_title: string | null;
  series_poster: string | null;
  series_backdrop_path: string | null;
  series_year: string | null;
  series_creator: string | null;
}

export interface CommentRow {
  id: number;
  body: string | null;
  likes_count: number;
  is_deleted: boolean;
  parent_id: number | null;
  created_at: Date;
  updated_at: Date;
  user_id: number | null;
  username: string | null;
  avatar_url: string | null;
}

export interface ReviewComment {
  id: number;
  parent_id: number | null;
  user_id: number | null;
  username: string | null;
  avatar_url: string | null;
  body: string | null;
  likes_count: number;
  is_liked: boolean;
  is_deleted: boolean;
  created_at: Date;
  replies: ReviewComment[];
}

interface CommentOwnerRow {
  id: number;
  user_id: number;
  review_id: number;
  parent_id: number | null;
}

interface LikeRow {
  user_id: number;
}

interface IdRow {
  id: number;
}

interface RatingFkRow {
  film_id: number | null;
  series_id: number | null;
}

type EntryLookup =
  | { by: 'review'; reviewId: number }
  | { by: 'rating'; ratingId: number };

async function resolveEntryRatingId(lookup: EntryLookup): Promise<number> {
  if (lookup.by === 'rating') return lookup.ratingId;
  const [review] = await query<{ rating_id: number }>(
    `SELECT rating_id FROM reviews WHERE id = ?`,
    [lookup.reviewId],
  );
  if (!review) {
    throw new AppError('Review not found', 404);
  }
  return review.rating_id;
}

async function fetchLogEntry(
  lookup: EntryLookup,
  requestingUserId: number | undefined,
): Promise<LogEntryDetail> {
  const ratingId = await resolveEntryRatingId(lookup);

  const [entry] = await query<EntryBaseRow>(
    `SELECT
       rev.id,
       r.id AS rating_id,
       rev.body,
       rev.contains_spoilers,
       rev.liked_title,
       rev.likes_count,
       COALESCE(rev.created_at, r.created_at) AS created_at,
       COALESCE(rev.updated_at, r.updated_at) AS updated_at,
       r.value AS value,
       r.watched_on,
       r.is_rewatch,
       u.id AS user_id,
       u.username,
       u.avatar_url,
       f.tmdb_id  AS film_tmdb_id,
       f.title    AS film_title,
       f.poster_path AS film_poster,
       f.backdrop_path AS film_backdrop_path,
       CASE WHEN f.release_date IS NOT NULL
            THEN DATE_FORMAT(f.release_date, '%Y') END AS film_year,
       (SELECT fc.person_name FROM film_credits fc
          WHERE fc.film_id = f.id AND fc.role = 'director'
          ORDER BY fc.id ASC LIMIT 1) AS film_director,
       s.tmdb_id  AS series_tmdb_id,
       s.title    AS series_title,
       s.poster_path AS series_poster,
       s.backdrop_path AS series_backdrop_path,
       CASE WHEN s.first_air_date IS NOT NULL
            THEN DATE_FORMAT(s.first_air_date, '%Y') END AS series_year,
       (SELECT sc.person_name FROM series_credits sc
          WHERE sc.series_id = s.id AND sc.role = 'director'
          ORDER BY sc.id ASC LIMIT 1) AS series_creator
     FROM ratings r
     LEFT JOIN reviews rev ON rev.rating_id = r.id
     JOIN users u ON r.user_id = u.id
     LEFT JOIN films f ON r.film_id = f.id
     LEFT JOIN series s ON r.series_id = s.id
     WHERE r.id = ?`,
    [ratingId],
  );

  if (!entry) {
    throw new AppError(
      lookup.by === 'review' ? 'Review not found' : 'Rating not found',
      404,
    );
  }

  const reviewId = entry.id;
  const backdrops =
    reviewId === null
      ? []
      : await query<BackdropRow>(
          `SELECT url, position FROM review_media
           WHERE review_id = ?
           ORDER BY position ASC`,
          [reviewId],
        );

  let is_liked = false;
  if (reviewId !== null && requestingUserId !== undefined) {
    const [like] = await query<LikeRow>(
      `SELECT user_id FROM review_likes WHERE user_id = ? AND review_id = ?`,
      [requestingUserId, reviewId],
    );
    is_liked = like !== undefined;
  }

  return {
    ...entry,
    body: entry.body ?? '',
    contains_spoilers: Boolean(entry.contains_spoilers),
    liked_title: Boolean(entry.liked_title),
    likes_count: entry.likes_count ?? 0,
    is_rewatch: Boolean(entry.is_rewatch),
    value: Number(entry.value),
    is_liked,
    backdrops,
  };
}

export async function getReviewById(
  reviewId: number,
  requestingUserId: number | undefined,
): Promise<LogEntryDetail> {
  return fetchLogEntry({ by: 'review', reviewId }, requestingUserId);
}

export async function getEntryByRatingId(
  ratingId: number,
  requestingUserId: number | undefined,
): Promise<LogEntryDetail> {
  return fetchLogEntry({ by: 'rating', ratingId }, requestingUserId);
}

export async function updateReview(
  reviewId: number,
  userId: number,
  data: UpdateReviewInput,
): Promise<{ reviewId: number }> {
  const [review] = await query<Review>(
    `SELECT id, user_id, rating_id FROM reviews WHERE id = ?`,
    [reviewId],
  );
  if (!review) {
    throw new AppError('Review not found', 404);
  }
  if (review.user_id !== userId) {
    throw new AppError('Forbidden', 403);
  }

  const changes = [data.body, data.contains_spoilers, data.liked_title];
  if (changes.some((value) => value !== undefined)) {
    await execute(
      `UPDATE reviews
          SET body              = IF(?, ?, body),
              contains_spoilers = IF(?, ?, contains_spoilers),
              liked_title       = IF(?, ?, liked_title)
        WHERE id = ?`,
      [
        ...assignIfSent(data.body),
        ...assignIfSent(data.contains_spoilers),
        ...assignIfSent(data.liked_title),
        reviewId,
      ],
    );
  }

  if (data.liked_title !== undefined) {
    const [ratingRow] = await query<RatingFkRow>(
      `SELECT film_id, series_id FROM ratings WHERE id = ?`,
      [review.rating_id],
    );
    const filmId = ratingRow.film_id;
    const seriesId = ratingRow.series_id;

    if (data.liked_title) {
      await execute(
        `INSERT IGNORE INTO title_likes (user_id, film_id, series_id) VALUES (?, ?, ?)`,
        [userId, filmId, seriesId],
      );
    } else {
      await execute(
        `DELETE FROM title_likes WHERE user_id = ?
         AND (film_id <=> ? OR series_id <=> ?)`,
        [userId, filmId, seriesId],
      );
    }
  }

  return { reviewId };
}

export async function deleteReview(reviewId: number, userId: number): Promise<void> {
  const [review] = await query<Review>(
    `SELECT id, user_id FROM reviews WHERE id = ?`,
    [reviewId],
  );
  if (!review) {
    throw new AppError('Review not found', 404);
  }
  if (review.user_id !== userId) {
    throw new AppError('Forbidden', 403);
  }

  await execute(`DELETE FROM reviews WHERE id = ?`, [reviewId]);
}

export async function likeReview(reviewId: number, userId: number): Promise<void> {
  const [review] = await query<IdRow>(
    `SELECT id FROM reviews WHERE id = ?`,
    [reviewId],
  );
  if (!review) {
    throw new AppError('Review not found', 404);
  }

  const result = await execute(
    `INSERT IGNORE INTO review_likes (user_id, review_id) VALUES (?, ?)`,
    [userId, reviewId],
  );

  if (result.affectedRows === 1) {
    await execute(
      `UPDATE reviews SET likes_count = likes_count + 1 WHERE id = ?`,
      [reviewId],
    );
  }
}

export async function unlikeReview(reviewId: number, userId: number): Promise<void> {
  const [review] = await query<IdRow>(
    `SELECT id FROM reviews WHERE id = ?`,
    [reviewId],
  );
  if (!review) {
    throw new AppError('Review not found', 404);
  }

  const result = await execute(
    `DELETE FROM review_likes WHERE user_id = ? AND review_id = ?`,
    [userId, reviewId],
  );

  if (result.affectedRows === 1) {
    await execute(
      `UPDATE reviews SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = ?`,
      [reviewId],
    );
  }
}

function maskDeleted(comment: CommentRow): CommentRow {
  if (!comment.is_deleted) return comment;
  return {
    ...comment,
    body: null,
    user_id: null,
    username: null,
    avatar_url: null,
  };
}

export interface GetCommentsOptions {
  requestingUserId: number | undefined;
}

export async function getReviewComments(
  reviewId: number,
  options: GetCommentsOptions,
): Promise<ReviewComment[]> {
  const [review] = await query<IdRow>(
    `SELECT id FROM reviews WHERE id = ?`,
    [reviewId],
  );
  if (!review) {
    throw new AppError('Review not found', 404);
  }

  const flat = await query<CommentRow>(
    `SELECT
       rc.id,
       rc.body,
       rc.likes_count,
       rc.is_deleted,
       rc.parent_id,
       rc.created_at,
       rc.updated_at,
       u.id AS user_id,
       u.username,
       u.avatar_url
     FROM review_comments rc
     JOIN users u ON rc.user_id = u.id
     WHERE rc.review_id = ?
     ORDER BY rc.created_at ASC`,
    [reviewId],
  );

  let likedSet = new Set<number>();
  if (options.requestingUserId !== undefined && flat.length > 0) {
    const likes = await queryMany<{ comment_id: number }>(
      `SELECT comment_id FROM comment_likes
       WHERE user_id = ? AND comment_id IN (?)`,
      [options.requestingUserId, flat.map((c) => c.id)],
    );
    likedSet = new Set(likes.map((l) => l.comment_id));
  }

  const toPublic = (row: CommentRow): ReviewComment => {
    const masked = maskDeleted(row);
    return {
      id: masked.id,
      parent_id: masked.parent_id,
      user_id: masked.user_id,
      username: masked.username,
      avatar_url: masked.avatar_url,
      body: masked.body,
      likes_count: masked.likes_count,
      is_liked: likedSet.has(masked.id),
      is_deleted: Boolean(masked.is_deleted),
      created_at: masked.created_at,
      replies: [],
    };
  };

  const topLevel = flat.filter((c) => c.parent_id === null).map(toPublic);
  const replies = flat.filter((c) => c.parent_id !== null).map(toPublic);

  const byParent = new Map<number, ReviewComment[]>();
  for (const reply of replies) {
    const parentId = reply.parent_id;
    if (parentId === null) continue;
    const arr = byParent.get(parentId) ?? [];
    arr.push(reply);
    byParent.set(parentId, arr);
  }

  for (const parent of topLevel) {
    parent.replies = byParent.get(parent.id) ?? [];
  }

  return topLevel;
}

export async function likeComment(commentId: number, userId: number): Promise<void> {
  const [comment] = await query<IdRow>(
    `SELECT id FROM review_comments WHERE id = ? AND is_deleted = 0`,
    [commentId],
  );
  if (!comment) {
    throw new AppError('Comment not found', 404);
  }

  const result = await execute(
    `INSERT IGNORE INTO comment_likes (user_id, comment_id) VALUES (?, ?)`,
    [userId, commentId],
  );

  if (result.affectedRows === 1) {
    await execute(
      `UPDATE review_comments SET likes_count = likes_count + 1 WHERE id = ?`,
      [commentId],
    );
  }
}

export async function unlikeComment(commentId: number, userId: number): Promise<void> {
  const [comment] = await query<IdRow>(
    `SELECT id FROM review_comments WHERE id = ?`,
    [commentId],
  );
  if (!comment) {
    throw new AppError('Comment not found', 404);
  }

  const result = await execute(
    `DELETE FROM comment_likes WHERE user_id = ? AND comment_id = ?`,
    [userId, commentId],
  );

  if (result.affectedRows === 1) {
    await execute(
      `UPDATE review_comments SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = ?`,
      [commentId],
    );
  }
}

export async function createReviewComment(
  reviewId: number,
  userId: number,
  data: CreateCommentInput,
): Promise<{ commentId: number }> {
  const [review] = await query<IdRow>(
    `SELECT id FROM reviews WHERE id = ?`,
    [reviewId],
  );
  if (!review) {
    throw new AppError('Review not found', 404);
  }

  if (data.parent_id) {
    const [parent] = await query<CommentOwnerRow>(
      `SELECT id, user_id, review_id, parent_id FROM review_comments WHERE id = ?`,
      [data.parent_id],
    );
    if (!parent || parent.review_id !== reviewId) {
      throw new AppError('Parent comment not found', 404);
    }
    if (parent.parent_id !== null) {
      throw new AppError('Replies to replies are not supported', 400);
    }
  }

  const result = await execute(
    `INSERT INTO review_comments (review_id, user_id, body, parent_id) VALUES (?, ?, ?, ?)`,
    [reviewId, userId, data.body, data.parent_id ?? null],
  );

  return { commentId: result.insertId };
}
