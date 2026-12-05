import type { SignOptions } from 'jsonwebtoken';
import { requireEnv } from './env';

type JwtDuration = Exclude<NonNullable<SignOptions['expiresIn']>, number>;

const MS_DURATION_PATTERN =
  /^(-?(?:\d+)?\.?\d+) *(milliseconds?|msecs?|ms|seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)?$/i;

function isJwtDuration(value: string): value is JwtDuration {
  return MS_DURATION_PATTERN.test(value);
}

function durationEnv(name: string, fallback: JwtDuration): JwtDuration {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  if (!isJwtDuration(value)) {
    throw new Error(`${name} must be a duration such as 15m or 7d, got "${value}"`);
  }
  return value;
}

export const JWT_ACCESS_SECRET = requireEnv('JWT_ACCESS_SECRET');
export const JWT_REFRESH_SECRET = requireEnv('JWT_REFRESH_SECRET');
export const JWT_ACCESS_EXPIRES_IN = durationEnv('JWT_ACCESS_EXPIRES_IN', '15m');
export const JWT_REFRESH_EXPIRES_IN = durationEnv('JWT_REFRESH_EXPIRES_IN', '7d');
