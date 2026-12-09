import type { Request, Response } from 'express';
import * as seriesService from '../services/series.service';
import { AppError } from '../utils/app-error';

function parseTmdbId(req: Request): number {
  const id = Number(req.params['tmdbId']);
  if (isNaN(id)) {
    throw new AppError('Invalid series ID', 400);
  }
  return id;
}

export async function getTrendingSeries(req: Request, res: Response): Promise<void> {
  const userId = req.user?.userId ?? null;
  const data = await seriesService.getTrendingSeries(userId);
  res.status(200).json({ data });
}

export async function getNewSeriesReleases(req: Request, res: Response): Promise<void> {
  const userId = req.user?.userId ?? null;
  const data = await seriesService.getNewSeries(userId);
  res.status(200).json({ data });
}

export async function searchSeries(req: Request, res: Response): Promise<void> {
  const { q } = req.query;
  if (!q || typeof q !== 'string' || q.trim() === '') {
    throw new AppError('Query required', 400);
  }
  const userId = req.user?.userId ?? null;
  const data = await seriesService.searchSeries(q.trim(), userId);
  res.status(200).json({ data });
}

export async function getSeriesById(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  const userId = req.user?.userId ?? null;
  const data = await seriesService.getSeriesDetail(tmdbId, userId);
  res.status(200).json({ data });
}

export async function getSeriesDistribution(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  const data = await seriesService.getSeriesRatingDistribution(tmdbId);
  res.status(200).json({ data });
}

export async function getSeriesWatchedBy(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  const userId = req.user?.userId ?? null;
  const data = await seriesService.getSeriesWatchedBy(tmdbId, userId);
  res.status(200).json({ data });
}

export async function getSeriesWatchlistedBy(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  const userId = req.user?.userId ?? null;
  const data = await seriesService.getSeriesWatchlistedBy(tmdbId, userId);
  res.status(200).json({ data });
}

export async function getSeriesMyLogs(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  if (!req.user) throw new AppError('Authentication required', 401);
  const data = await seriesService.getSeriesMyLogs(tmdbId, req.user.userId);
  res.status(200).json({ data });
}

export async function getSeriesDisplayPrefs(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  if (!req.user) throw new AppError('Authentication required', 401);
  const data = await seriesService.getSeriesDisplayPrefs(tmdbId, req.user.userId);
  res.status(200).json({ data });
}

export async function updateSeriesDisplayPrefs(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  if (!req.user) throw new AppError('Authentication required', 401);

  const body = req.body as {
    custom_poster_path?: string | null;
    custom_backdrop_path?: string | null;
  };

  const validatePath = (key: string, val: unknown): string | null | undefined => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val !== 'string' || val.length > 500) {
      throw new AppError(`Invalid ${key}`, 400);
    }
    return val;
  };

  const posterPath = validatePath('custom_poster_path', body.custom_poster_path);
  const backdropPath = validatePath('custom_backdrop_path', body.custom_backdrop_path);

  const data = await seriesService.setSeriesDisplayPrefs(
    tmdbId,
    req.user.userId,
    posterPath,
    backdropPath,
  );
  res.status(200).json({ data });
}

export async function getSeriesImages(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  const data = await seriesService.getSeriesImages(tmdbId);
  res.status(200).json({ data });
}

export async function getSeriesCredits(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  const data = await seriesService.getSeriesCredits(tmdbId);
  res.status(200).json({ data });
}

export async function getSeriesTrailer(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  const data = await seriesService.getSeriesTrailer(tmdbId);
  res.status(200).json({ data });
}

export async function likeSeries(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  if (!req.user) throw new AppError('Authentication required', 401);
  await seriesService.likeSeries(tmdbId, req.user.userId);
  res.status(200).json({ message: 'Series liked' });
}

export async function unlikeSeries(req: Request, res: Response): Promise<void> {
  const tmdbId = parseTmdbId(req);
  if (!req.user) throw new AppError('Authentication required', 401);
  await seriesService.unlikeSeries(tmdbId, req.user.userId);
  res.status(200).json({ message: 'Series unliked' });
}
