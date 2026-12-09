import type { Request, Response } from 'express';
import { requireAuthUserId } from '../middleware/auth';
import * as ratingsService from '../services/ratings.service';
import { AppError } from '../utils/app-error';
import { createRatingSchema, updateRatingSchema } from '../validators/rating.validators';

function parseId(value: string, label: string): number {
  const id = Number(value);
  if (isNaN(id)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return id;
}

export async function createRating(req: Request, res: Response): Promise<void> {
  const data = createRatingSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await ratingsService.createRating(userId, data);
  res.status(201).json({ data: result, message: 'Logged successfully' });
}

export async function updateRating(req: Request, res: Response): Promise<void> {
  const ratingId = parseId(String(req.params['id']), 'rating ID');
  const data = updateRatingSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await ratingsService.updateRating(ratingId, userId, data);
  res.status(200).json({ data: result, message: 'Log updated' });
}

export async function deleteRating(req: Request, res: Response): Promise<void> {
  const ratingId = parseId(String(req.params['id']), 'rating ID');
  const userId = requireAuthUserId(req);
  await ratingsService.deleteRating(ratingId, userId);
  res.status(200).json({ message: 'Log deleted' });
}

export async function getLoggedMembership(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await ratingsService.getLoggedMembership(userId);
  res.status(200).json({ data });
}

export async function getRatingsByUser(req: Request, res: Response): Promise<void> {
  const userId = parseId(String(req.params['userId']), 'user ID');

  const rawType = req.query['type'];
  let type: 'film' | 'series' | undefined;
  if (rawType === 'film' || rawType === 'series') {
    type = rawType;
  }

  const limit = Math.min(Number(req.query['limit'] ?? 20) || 20, 100);
  const page = Math.max(Number(req.query['page'] ?? 1) || 1, 1);

  const rawDistinct = req.query['distinct'];
  const distinct = rawDistinct === '1' || rawDistinct === 'true';
  const rawSort = req.query['sort'];
  const sort = typeof rawSort === 'string' ? rawSort : undefined;

  const result = await ratingsService.getRatingsByUser(userId, {
    type,
    page,
    limit,
    distinct,
    sort,
  });
  res.status(200).json(result);
}
