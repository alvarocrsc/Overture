import type { Request, Response, NextFunction } from 'express';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../utils/app-error';
import { logError } from '../utils/log-error';

/**
 * Global Express error handler. Must be registered as the last middleware
 * in app.ts. Express 5 automatically forwards errors thrown inside async
 * route handlers to this handler without needing next(err) wrappers.
 *
 * Handles:
 * - AppError  → returns its statusCode
 * - ZodError  → 400
 * - JWT errors → 401
 * - All others → 500
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  // next is required for Express to recognise this as an error handler
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logError(`Request failed with ${err.statusCode}:`, err.logDetail ?? err.message);
    }
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof MulterError) {
    res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Validation error', details: err.issues });
    return;
  }

  if (err instanceof TokenExpiredError) {
    res.status(401).json({ error: 'Token expired' });
    return;
  }

  if (err instanceof JsonWebTokenError) {
    res.status(401).json({ error: 'Invalid token' });
    return;
  }

  if (isExposedClientError(err)) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  logError('Request failed', err);
  res.status(500).json({ error: 'An unexpected error occurred' });
}

function isExposedClientError(err: unknown): err is Error & { status: number } {
  return (
    err instanceof Error &&
    'expose' in err &&
    err.expose === true &&
    'status' in err &&
    typeof err.status === 'number' &&
    err.status >= 400 &&
    err.status < 500
  );
}
