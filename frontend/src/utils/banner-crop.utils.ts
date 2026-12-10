import type { NormalizedCrop } from '@/src/types/profile.types';

export interface FrameGeometry {
  srcW: number;
  srcH: number;
  frameW: number;
  frameH: number;
}

export interface CropTransform {
  zoom: number;
  tx: number;
  ty: number;
}

export type TransformInput = FrameGeometry & CropTransform;

export type TmdbBannerSize = 'w780' | 'w1280' | 'original';

export const BANNER_ASPECT = 390 / 350;

const MAX_ZOOM_CAP = 4;

const RUBBER_BAND_RATIO = 0.1;

const STORED_CROP_SCALE = 1_000_000;

const CROP_MATCH_TOLERANCE = 0.0005;

const TMDB_BANNER_WIDTHS: readonly (readonly [TmdbBannerSize, number])[] = [
  ['w780', 780],
  ['w1280', 1280],
];

function clamp(value: number, min: number, max: number): number {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

export function coverScale(srcW: number, srcH: number, frameW: number, frameH: number): number {
  'worklet';
  return Math.max(frameW / srcW, frameH / srcH);
}

export function transformToCrop({ srcW, srcH, frameW, frameH, zoom, tx, ty }: TransformInput): NormalizedCrop {
  'worklet';
  const scale = coverScale(srcW, srcH, frameW, frameH) * zoom;
  const displayW = srcW * scale;
  const displayH = srcH * scale;
  const w = frameW / displayW;
  const h = frameH / displayH;
  return { x: 0.5 - w / 2 - tx / displayW, y: 0.5 - h / 2 - ty / displayH, w, h };
}

export function cropToTransform({
  srcW,
  srcH,
  frameW,
  frameH,
  crop,
}: FrameGeometry & { crop: NormalizedCrop }): CropTransform {
  'worklet';
  const baseScale = coverScale(srcW, srcH, frameW, frameH);
  const zoom = frameW / (crop.w * srcW * baseScale);
  const displayW = srcW * baseScale * zoom;
  const displayH = srcH * baseScale * zoom;
  return {
    zoom,
    tx: displayW * (0.5 - crop.x - crop.w / 2),
    ty: displayH * (0.5 - crop.y - crop.h / 2),
  };
}

export function clampTranslation({ srcW, srcH, frameW, frameH, zoom, tx, ty }: TransformInput): CropTransform {
  'worklet';
  const scale = coverScale(srcW, srcH, frameW, frameH) * zoom;
  const limitX = Math.max(0, (srcW * scale - frameW) / 2);
  const limitY = Math.max(0, (srcH * scale - frameH) / 2);
  return { zoom, tx: clamp(tx, -limitX, limitX), ty: clamp(ty, -limitY, limitY) };
}

export function centeredCrop(srcW: number, srcH: number): NormalizedCrop {
  'worklet';
  const isWider = srcW / srcH > BANNER_ASPECT;
  const w = isWider ? (srcH * BANNER_ASPECT) / srcW : 1;
  const h = isWider ? 1 : srcW / (BANNER_ASPECT * srcH);
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

export function maxZoom({ srcW, srcH, frameW, frameH }: FrameGeometry, pixelRatio: number): number {
  'worklet';
  const sourcePixelsLimit = 1 / (coverScale(srcW, srcH, frameW, frameH) * pixelRatio);
  return Math.max(1, Math.min(MAX_ZOOM_CAP, sourcePixelsLimit));
}

export function rubberBand(value: number, min: number, max: number): number {
  'worklet';
  if (value > max) {
    const reach = max * RUBBER_BAND_RATIO;
    return max + reach * (1 - Math.exp(-(value - max) / reach));
  }
  if (value < min) {
    const reach = min * RUBBER_BAND_RATIO;
    return min - reach * (1 - Math.exp(-(min - value) / reach));
  }
  return value;
}

export function pickTmdbSize(frameW: number, crop: NormalizedCrop, pixelRatio: number): TmdbBannerSize {
  'worklet';
  const neededWidth = (frameW * pixelRatio) / crop.w;
  const fitting = TMDB_BANNER_WIDTHS.find(([, width]) => width >= neededWidth);
  return fitting ? fitting[0] : 'original';
}

function roundStored(value: number): number {
  'worklet';
  return Math.round(value * STORED_CROP_SCALE) / STORED_CROP_SCALE;
}

export function toStoredCrop(crop: NormalizedCrop): NormalizedCrop {
  'worklet';
  const w = roundStored(clamp(crop.w, 1 / STORED_CROP_SCALE, 1));
  const h = roundStored(clamp(crop.h, 1 / STORED_CROP_SCALE, 1));
  return {
    x: roundStored(clamp(crop.x, 0, 1 - w)),
    y: roundStored(clamp(crop.y, 0, 1 - h)),
    w,
    h,
  };
}

export function cropsMatch(a: NormalizedCrop, b: NormalizedCrop): boolean {
  'worklet';
  return (
    Math.abs(a.x - b.x) <= CROP_MATCH_TOLERANCE &&
    Math.abs(a.y - b.y) <= CROP_MATCH_TOLERANCE &&
    Math.abs(a.w - b.w) <= CROP_MATCH_TOLERANCE &&
    Math.abs(a.h - b.h) <= CROP_MATCH_TOLERANCE
  );
}
