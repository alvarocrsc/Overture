import { z } from 'zod';

function isTenthStep(value: number): boolean {
  return Math.abs(value * 10 - Math.round(value * 10)) < 1e-9;
}

export const canonicalRatingValue = z
  .number()
  .min(0)
  .max(10)
  .refine(isTenthStep, {
    message: 'Rating value must be between 0.0 and 10.0 in 0.1 increments',
  });
