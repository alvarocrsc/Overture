import type { Request, Response } from 'express';
import { requireAuthUserId } from '../middleware/auth';
import * as reviewsService from '../services/reviews.service';
import { AppError } from '../utils/app-error';
import { updateReviewSchema, createCommentSchema } from '../validators/review.validators';

/**
 * Parses a numeric ID from a route parameter, throwing 400 if invalid.
 * @param value - The raw string from req.params.
 * @param label - Human-readable label for the error message.
 */
function parseId(value: string, label: string): number {
  const id = Number(value);
  if (isNaN(id)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return id;
}

/** GET /api/v1/reviews/:id */
export async function getReviewById(req: Request, res: Response): Promise<void> {
  const reviewId = parseId(String(req.params['id']), 'review ID');
  const requestingUserId = req.user?.userId;
  const review = await reviewsService.getReviewById(reviewId, requestingUserId);
  res.status(200).json({ data: review });
}

/** GET /api/v1/reviews/by-rating/:ratingId */
export async function getEntryByRatingId(req: Request, res: Response): Promise<void> {
  const ratingId = parseId(String(req.params['ratingId']), 'rating ID');
  const requestingUserId = req.user?.userId;
  const entry = await reviewsService.getEntryByRatingId(ratingId, requestingUserId);
  res.status(200).json({ data: entry });
}

/** PUT /api/v1/reviews/:id */
export async function updateReview(req: Request, res: Response): Promise<void> {
  const reviewId = parseId(String(req.params['id']), 'review ID');
  const data = updateReviewSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await reviewsService.updateReview(reviewId, userId, data);
  res.status(200).json({ data: result, message: 'Review updated' });
}

/** DELETE /api/v1/reviews/:id */
export async function deleteReview(req: Request, res: Response): Promise<void> {
  const reviewId = parseId(String(req.params['id']), 'review ID');
  const userId = requireAuthUserId(req);
  await reviewsService.deleteReview(reviewId, userId);
  res.status(200).json({ message: 'Review deleted' });
}

/** POST /api/v1/reviews/:id/like */
export async function likeReview(req: Request, res: Response): Promise<void> {
  const reviewId = parseId(String(req.params['id']), 'review ID');
  const userId = requireAuthUserId(req);
  await reviewsService.likeReview(reviewId, userId);
  res.status(200).json({ message: 'Review liked' });
}

/** DELETE /api/v1/reviews/:id/like */
export async function unlikeReview(req: Request, res: Response): Promise<void> {
  const reviewId = parseId(String(req.params['id']), 'review ID');
  const userId = requireAuthUserId(req);
  await reviewsService.unlikeReview(reviewId, userId);
  res.status(200).json({ message: 'Review unliked' });
}

/** GET /api/v1/reviews/:id/comments */
export async function getReviewComments(req: Request, res: Response): Promise<void> {
  const reviewId = parseId(String(req.params['id']), 'review ID');
  const requestingUserId = req.user?.userId;
  const data = await reviewsService.getReviewComments(reviewId, { requestingUserId });
  res.status(200).json({ data });
}

/** POST /api/v1/reviews/:id/comments */
export async function createReviewComment(req: Request, res: Response): Promise<void> {
  const reviewId = parseId(String(req.params['id']), 'review ID');
  const data = createCommentSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await reviewsService.createReviewComment(reviewId, userId, data);
  res.status(201).json({ data: result, message: 'Comment added' });
}

/** POST /api/v1/reviews/:id/comments/:commentId/like */
export async function likeComment(req: Request, res: Response): Promise<void> {
  const commentId = parseId(String(req.params['commentId']), 'comment ID');
  const userId = requireAuthUserId(req);
  await reviewsService.likeComment(commentId, userId);
  res.status(200).json({ message: 'Comment liked' });
}

/** DELETE /api/v1/reviews/:id/comments/:commentId/like */
export async function unlikeComment(req: Request, res: Response): Promise<void> {
  const commentId = parseId(String(req.params['commentId']), 'comment ID');
  const userId = requireAuthUserId(req);
  await reviewsService.unlikeComment(commentId, userId);
  res.status(200).json({ message: 'Comment unliked' });
}
