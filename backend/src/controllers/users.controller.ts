import type { Request, Response } from 'express';
import { requireAuthUserId } from '../middleware/auth';
import * as usersService from '../services/users.service';
import * as profileBackdropService from '../services/profile-backdrop.service';
import { AppError } from '../utils/app-error';
import {
  backdropOptionsQuerySchema,
  profileBannerSchema,
  titleBackdropsParamsSchema,
  updateFavoritesSchema,
  updateMeSchema,
} from '../validators/user.validators';

function parseUserIdParam(raw: unknown): number {
  const value: unknown = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid user id', 400);
  }
  return id;
}

export async function getMe(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.getUserProfile(userId, userId);
  res.status(200).json({ data });
}

export async function updateMe(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.updateUserProfile(userId, updateMeSchema.parse(req.body));
  res.status(200).json({ data });
}

export async function getUserById(req: Request, res: Response): Promise<void> {
  const targetId = parseUserIdParam(req.params['id']);
  const viewerId = req.user?.userId ?? null;
  const data = await usersService.getUserProfile(targetId, viewerId);
  res.status(200).json({ data });
}

export async function followUser(req: Request, res: Response): Promise<void> {
  const followerId = requireAuthUserId(req);
  const followingId = parseUserIdParam(req.params['id']);
  await usersService.followUser(followerId, followingId);
  res.status(200).json({ data: { following: true } });
}

export async function unfollowUser(req: Request, res: Response): Promise<void> {
  const followerId = requireAuthUserId(req);
  const followingId = parseUserIdParam(req.params['id']);
  await usersService.unfollowUser(followerId, followingId);
  res.status(200).json({ data: { following: false } });
}

export async function getFollowers(req: Request, res: Response): Promise<void> {
  const targetId = parseUserIdParam(req.params['id']);
  const data = await usersService.getFollowers(targetId);
  res.status(200).json({ data });
}

export async function getFollowing(req: Request, res: Response): Promise<void> {
  const targetId = parseUserIdParam(req.params['id']);
  const data = await usersService.getFollowing(targetId);
  res.status(200).json({ data });
}

export async function getMyFavorites(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.getUserFavorites(userId);
  res.status(200).json({ data });
}

export async function getMyBackdropOptions(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const params = backdropOptionsQuerySchema.parse(req.query);
  const page = await profileBackdropService.getBackdropOptions(userId, params);
  res.status(200).json(page);
}

export async function getMyTitleBackdrops(req: Request, res: Response): Promise<void> {
  const { mediaType, tmdbId } = titleBackdropsParamsSchema.parse(req.params);
  const data = await profileBackdropService.getTitleBackdrops(mediaType, tmdbId);
  res.status(200).json({ data });
}

export async function saveMyProfileBanner(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.setProfileBanner(userId, profileBannerSchema.parse(req.body));
  res.status(200).json({ data });
}

export async function clearMyProfileBanner(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.clearProfileBanner(userId);
  res.status(200).json({ data });
}

export async function getUserFavoritesById(req: Request, res: Response): Promise<void> {
  const targetId = parseUserIdParam(req.params['id']);
  const data = await usersService.getUserFavorites(targetId);
  res.status(200).json({ data });
}

export async function updateMyFavorites(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await usersService.updateUserFavorites(userId, updateFavoritesSchema.parse(req.body));
  res.status(200).json({ data });
}

export async function getMyFriendsActivity(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const rawType = req.query['type'];
  const type = rawType === 'series' ? 'series' : 'film';
  const data = await usersService.getFriendsActivity(userId, type);
  res.status(200).json({ data });
}

export async function getMyDivides(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const rawType = req.query['type'];
  const type = rawType === 'series' ? 'series' : 'film';
  const data = await usersService.getDividesYourFriends(userId, type);
  res.status(200).json({ data });
}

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
