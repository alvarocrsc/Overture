import type { Request, Response } from 'express';
import { requireAuthUserId } from '../middleware/auth';
import * as statsService from '../services/stats.service';
import { AppError } from '../utils/app-error';

export async function getMyStats(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const rawPeriod = typeof req.query['period'] === 'string' ? req.query['period'] : undefined;
  const period = statsService.resolvePeriod(rawPeriod);
  const data = await statsService.getMyStats(userId, period);
  res.status(200).json({ data });
}

export async function getUserStats(req: Request, res: Response): Promise<void> {
  const raw = req.params['id'];
  const targetId = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw new AppError('Invalid user id', 400);
  }
  const rawPeriod = typeof req.query['period'] === 'string' ? req.query['period'] : undefined;
  const period = statsService.resolvePeriod(rawPeriod);
  const data = await statsService.getMyStats(targetId, period);
  res.status(200).json({ data });
}
