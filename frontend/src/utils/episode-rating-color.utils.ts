export interface RatingColorTier {
  min: number;
  max: number;
  color: string;
  textColor: string;
}

const ON_LIGHT = '#000000';
const ON_DARK = '#FFFFFF';

export const RATING_COLOR_TIERS: RatingColorTier[] = [
  { min: 10.0, max: 10.0, color: '#196A3B', textColor: ON_DARK },
  { min: 8.0, max: 9.9, color: '#28B563', textColor: ON_LIGHT },
  { min: 6.0, max: 7.9, color: '#F5D040', textColor: '#353434' },
  { min: 4.0, max: 5.9, color: '#F0883E', textColor: ON_LIGHT },
  { min: 0.1, max: 3.9, color: '#E5484D', textColor: ON_DARK },
];

export const RATING_EMPTY_COLOR = '#292929';

export function getRatingTier(value: number | null): RatingColorTier | null {
  if (value === null || !Number.isFinite(value)) return null;
  return (
    RATING_COLOR_TIERS.find((t) => value >= t.min && value <= t.max + 1e-9) ??
    null
  );
}

export function getRatingColor(value: number | null): string | null {
  return getRatingTier(value)?.color ?? null;
}

export function formatRatingValue(value: number): string {
  return value.toFixed(1);
}
