import type { RatingFormat } from '@/src/types/profile.types';

export const CANONICAL_MIN = 0;
export const CANONICAL_MAX = 10;

export const STAR_MAX = 5;
export const STAR_STEP = 0.5;

const CANONICAL_PER_STAR = 2;

export function toStarValue(canonical: number | null): number | null {
  if (canonical === null || !Number.isFinite(canonical)) return null;
  const stars = canonical / CANONICAL_PER_STAR;
  return Math.round(stars / STAR_STEP) * STAR_STEP;
}

export function toCanonicalValue(stars: number): number {
  return Number((stars * CANONICAL_PER_STAR).toFixed(1));
}

export function formatRatingDelta(delta: number, format: RatingFormat): string {
  const scaled = format === 'numeric' ? delta : delta / CANONICAL_PER_STAR;
  return scaled.toFixed(1);
}

export interface RatingBin {
  value: number;
  count: number;
}

export const RATING_BIN_COUNT = 10;

export function toRatingBins(
  distribution: readonly { value: number; count: number }[],
): RatingBin[] {
  const counts = new Array<number>(RATING_BIN_COUNT).fill(0);

  for (const row of distribution) {
    if (!Number.isFinite(row.value)) continue;
    const bucket = Math.ceil(Math.max(row.value, 0.1));
    const index = Math.min(Math.max(bucket, 1), RATING_BIN_COUNT) - 1;
    counts[index] += Number(row.count);
  }

  return counts.map((count, i) => ({ value: i + 1, count }));
}

export function formatRating(
  canonical: number | null,
  format: RatingFormat,
): string | null {
  if (canonical === null || !Number.isFinite(canonical)) return null;

  if (format === 'numeric') return canonical.toFixed(1);

  const stars = toStarValue(canonical);
  if (stars === null) return null;
  return Number.isInteger(stars) ? String(stars) : stars.toFixed(1);
}
