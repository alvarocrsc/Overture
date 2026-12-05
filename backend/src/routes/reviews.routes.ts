import { Router } from 'express';
import {
  getReviewById,
  getEntryByRatingId,
  updateReview,
  deleteReview,
  likeReview,
  unlikeReview,
  getReviewComments,
  createReviewComment,
  likeComment,
  unlikeComment,
} from '../controllers/reviews.controller';
import { optionalAccessToken, verifyAccessToken } from '../middleware/auth';

const router = Router();

// Declared before '/:id' so the literal segment always wins the match.
router.get('/by-rating/:ratingId', optionalAccessToken, getEntryByRatingId);
router.get('/:id', optionalAccessToken, getReviewById);
router.put('/:id', verifyAccessToken, updateReview);
router.delete('/:id', verifyAccessToken, deleteReview);
router.post('/:id/like', verifyAccessToken, likeReview);
router.delete('/:id/like', verifyAccessToken, unlikeReview);
router.get('/:id/comments', optionalAccessToken, getReviewComments);
router.post('/:id/comments', verifyAccessToken, createReviewComment);
router.post('/:id/comments/:commentId/like', verifyAccessToken, likeComment);
router.delete('/:id/comments/:commentId/like', verifyAccessToken, unlikeComment);

export default router;
