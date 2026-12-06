import type { Request, Response } from 'express';
import { requireAuthUserId } from '../middleware/auth';
import * as usersService from '../services/users.service';
import * as profileBackdropService from '../services/profile-backdrop.service';
import { AppError } from '../utils/app-error';
import {
  backdropOptionsQuerySchema,
  updateFavoritesSchema,
  updateMeSchema,
} from '../validators/user.validators';

/** Parses `:id` route param and ensures it is a positive integer. */
function parseUserIdParam(raw: unknown): number {
  const value: unknown = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid user id', 400);
  }
  return id;
}

/** GET /api/v1/users/me */
export async function getMe(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.getUserProfile(userId, userId);
  res.status(200).json({ data });
}

/** PUT /api/v1/users/me */
export async function updateMe(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.updateUserProfile(userId, updateMeSchema.parse(req.body));
  res.status(200).json({ data });
}

/** GET /api/v1/users/:id */
export async function getUserById(req: Request, res: Response): Promise<void> {
  const targetId = parseUserIdParam(req.params['id']);
  const viewerId = req.user?.userId ?? null;
  const data = await usersService.getUserProfile(targetId, viewerId);
  res.status(200).json({ data });
}

/** POST /api/v1/users/:id/follow */
export async function followUser(req: Request, res: Response): Promise<void> {
  const followerId = requireAuthUserId(req);
  const followingId = parseUserIdParam(req.params['id']);
  await usersService.followUser(followerId, followingId);
  res.status(200).json({ data: { following: true } });
}

/** DELETE /api/v1/users/:id/follow */
export async function unfollowUser(req: Request, res: Response): Promise<void> {
  const followerId = requireAuthUserId(req);
  const followingId = parseUserIdParam(req.params['id']);
  await usersService.unfollowUser(followerId, followingId);
  res.status(200).json({ data: { following: false } });
}

/** GET /api/v1/users/:id/followers */
export async function getFollowers(req: Request, res: Response): Promise<void> {
  const targetId = parseUserIdParam(req.params['id']);
  const data = await usersService.getFollowers(targetId);
  res.status(200).json({ data });
}

/** GET /api/v1/users/:id/following */
export async function getFollowing(req: Request, res: Response): Promise<void> {
  const targetId = parseUserIdParam(req.params['id']);
  const data = await usersService.getFollowing(targetId);
  res.status(200).json({ data });
}

/** GET /api/v1/users/me/favorites */
export async function getMyFavorites(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.getUserFavorites(userId);
  res.status(200).json({ data });
}

/** GET /api/v1/users/me/backdrop-options?q=&page=&limit= */
export async function getMyBackdropOptions(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const params = backdropOptionsQuerySchema.parse(req.query);
  const page = await profileBackdropService.getBackdropOptions(userId, params);
  res.status(200).json(page);
}

/** GET /api/v1/users/:id/favorites */
export async function getUserFavoritesById(req: Request, res: Response): Promise<void> {
  const targetId = parseUserIdParam(req.params['id']);
  const data = await usersService.getUserFavorites(targetId);
  res.status(200).json({ data });
}

/** PUT /api/v1/users/me/favorites */
export async function updateMyFavorites(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.updateUserFavorites(userId, updateFavoritesSchema.parse(req.body));
  res.status(200).json({ data });
}

/** GET /api/v1/users/me/friends-activity?type=film|series */
export async function getMyFriendsActivity(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const rawType = req.query['type'];
  const type = rawType === 'series' ? 'series' : 'film';
  const data = await usersService.getFriendsActivity(userId, type);
  res.status(200).json({ data });
}

/** GET /api/v1/users/me/divides?type=film|series */
export async function getMyDivides(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const rawType = req.query['type'];
  const type = rawType === 'series' ? 'series' : 'film';
  const data = await usersService.getDividesYourFriends(userId, type);
  res.status(200).json({ data });
}

/** POST /api/v1/users/me/avatar (multipart/form-data, field: `avatar`) */
export async function uploadAvatar(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);

  if (!req.file) {
    throw new AppError('No image file provided', 400);
  }

  const avatarUrl = await usersService.uploadAvatar(
    userId,
    req.file.buffer,
    req.file.mimetype,
  );

  res.status(200).json({
    data: { avatar_url: avatarUrl },
    message: 'Avatar updated successfully',
  });
}
