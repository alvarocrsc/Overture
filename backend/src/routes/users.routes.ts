import { Router } from 'express';
import {
  getMe,
  updateMe,
  getUserById,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
  getMyFavorites,
  updateMyFavorites,
  getUserFavoritesById,
  getMyFriendsActivity,
  getMyDivides,
  getMyBackdropOptions,
  getMyTitleBackdrops,
  saveMyProfileBanner,
  clearMyProfileBanner,
  uploadAvatar,
} from '../controllers/users.controller';
import { verifyAccessToken, optionalAccessToken } from '../middleware/auth';
import { upload } from '../middleware/upload';

const router = Router();

router.get('/me', verifyAccessToken, getMe);
router.put('/me', verifyAccessToken, updateMe);
router.post(
  '/me/avatar',
  verifyAccessToken,
  upload.single('avatar'),
  uploadAvatar,
);
router.get('/me/favorites', verifyAccessToken, getMyFavorites);
router.put('/me/favorites', verifyAccessToken, updateMyFavorites);
router.get('/me/friends-activity', verifyAccessToken, getMyFriendsActivity);
router.get('/me/divides', verifyAccessToken, getMyDivides);
router.get('/me/backdrop-options', verifyAccessToken, getMyBackdropOptions);
router.get(
  '/me/backdrop-options/:mediaType/:tmdbId/backdrops',
  verifyAccessToken,
  getMyTitleBackdrops,
);
router.put('/me/profile-banner', verifyAccessToken, saveMyProfileBanner);
router.delete('/me/profile-banner', verifyAccessToken, clearMyProfileBanner);

router.get('/:id', optionalAccessToken, getUserById);
router.get('/:id/favorites', getUserFavoritesById);
router.post('/:id/follow', verifyAccessToken, followUser);
router.delete('/:id/follow', verifyAccessToken, unfollowUser);
router.get('/:id/followers', getFollowers);
router.get('/:id/following', getFollowing);

export default router;
