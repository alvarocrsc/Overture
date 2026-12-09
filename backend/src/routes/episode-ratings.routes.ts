import { Router } from 'express';
import {
  getSeasonSummaries,
  getEpisodeRatingsGrid,
  getSeasonEpisodes,
  logEntireSeason,
  createEpisodeRating,
  updateEpisodeRating,
  deleteEpisodeRating,
} from '../controllers/episode-ratings.controller';
import { verifyAccessToken, optionalAccessToken } from '../middleware/auth';

const router = Router();

router.get('/series/:tmdbId/seasons', optionalAccessToken, getSeasonSummaries);
router.get('/series/:tmdbId/episode-ratings', optionalAccessToken, getEpisodeRatingsGrid);
router.get('/series/:tmdbId/season/:seasonNumber', optionalAccessToken, getSeasonEpisodes);
router.post('/series/:tmdbId/season/:seasonNumber/log-all', verifyAccessToken, logEntireSeason);

router.post('/episode-ratings', verifyAccessToken, createEpisodeRating);
router.put('/episode-ratings/:id', verifyAccessToken, updateEpisodeRating);
router.delete('/episode-ratings/:id', verifyAccessToken, deleteEpisodeRating);

export default router;
