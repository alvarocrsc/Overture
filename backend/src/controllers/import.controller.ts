import type { Request, Response } from 'express';
import { requireAuthUserId } from '../middleware/auth';
import * as importService from '../services/import.service';
import { AppError } from '../utils/app-error';

export async function startImport(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    throw new AppError('No file uploaded', 400);
  }
  const userId = requireAuthUserId(req);
  const jobId = await importService.startImportJob(userId, req.file.path);
  res.status(202).json({ data: { jobId }, message: 'Import started' });
}

export async function getImportStatus(req: Request, res: Response): Promise<void> {
  const jobId = Number(req.params['id']);
  if (isNaN(jobId)) {
    throw new AppError('Invalid import job ID', 400);
  }
  const userId = requireAuthUserId(req);
  const job = await importService.getImportJob(jobId, userId);
  if (!job) {
    throw new AppError('Import job not found', 404);
  }
  res.status(200).json({ data: job });
}
