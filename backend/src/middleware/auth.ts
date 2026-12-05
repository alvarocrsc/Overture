import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_ACCESS_SECRET } from '../config/jwt';
import type { AuthPayload } from '../types/auth.types';
import { AppError } from '../utils/app-error';

const BEARER_PREFIX = 'Bearer ';

function bearerToken(req: Request): string | undefined {
  const authHeader = req.headers['authorization'];
  return authHeader?.startsWith(BEARER_PREFIX)
    ? authHeader.slice(BEARER_PREFIX.length)
    : undefined;
}

function decodeAccessToken(token: string): AuthPayload {
  return jwt.verify(token, JWT_ACCESS_SECRET) as AuthPayload;
}

export function verifyAccessToken(req: Request, _res: Response, next: NextFunction): void {
  const token = bearerToken(req);
  if (token === undefined) {
    throw new AppError('Access token missing or malformed', 401);
  }
  req.user = decodeAccessToken(token);
  next();
}

// A present but expired token must fail with 401 rather than fall back to
// anonymous, so the client's refresh interceptor renews it and the
// viewer-specific fields of a public endpoint never silently disappear.
export function optionalAccessToken(req: Request, _res: Response, next: NextFunction): void {
  const token = bearerToken(req);
  if (token !== undefined) {
    req.user = decodeAccessToken(token);
  }
  next();
}

export function requireAuthUserId(req: Request): number {
  if (req.user === undefined) {
    throw new AppError('Authentication required', 401);
  }
  return req.user.userId;
}
