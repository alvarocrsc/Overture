import { describe, expect, it } from 'vitest';

import {
  BANNER_ASPECT,
  centeredCrop,
  clampTranslation,
  cropToTransform,
  cropsMatch,
  maxZoom,
  pickTmdbSize,
  rubberBand,
  toStoredCrop,
  transformToCrop,
  type FrameGeometry,
} from './banner-crop.utils';
import type { NormalizedCrop } from '@/src/types/profile.types';

const FRAME_H = 190;
const FRAME_W = FRAME_H * BANNER_ASPECT;

const SOURCES: readonly (readonly [string, number, number])[] = [
  ['16:9', 1920, 1080],
  ['4:3', 1600, 1200],
  ['21:9', 2520, 1080],
  ['2:3', 1000, 1500],
  ['exact', 1170, 1050],
];

function geometry(srcW: number, srcH: number): FrameGeometry {
  return { srcW, srcH, frameW: FRAME_W, frameH: FRAME_H };
}

function expectCropClose(actual: NormalizedCrop, expected: NormalizedCrop): void {
  expect(actual.x).toBeCloseTo(expected.x, 9);
  expect(actual.y).toBeCloseTo(expected.y, 9);
  expect(actual.w).toBeCloseTo(expected.w, 9);
  expect(actual.h).toBeCloseTo(expected.h, 9);
}

describe('transformToCrop and cropToTransform', () => {
  it.each(SOURCES)('round-trips a %s source at several zooms and offsets', (_label, srcW, srcH) => {
    const frame = geometry(srcW, srcH);
    for (const zoom of [1, 1.5, 2.75, 4]) {
      const transform = clampTranslation({ ...frame, zoom, tx: 37 * zoom, ty: -21 * zoom });
      const crop = transformToCrop({ ...frame, ...transform });
      const restored = cropToTransform({ ...frame, crop });
      expect(restored.zoom).toBeCloseTo(transform.zoom, 9);
      expect(restored.tx).toBeCloseTo(transform.tx, 9);
      expect(restored.ty).toBeCloseTo(transform.ty, 9);
      expectCropClose(transformToCrop({ ...frame, ...restored }), crop);
    }
  });

  it.each(SOURCES)('keeps the banner shape for a %s source', (_label, srcW, srcH) => {
    const crop = transformToCrop({ ...geometry(srcW, srcH), zoom: 2.2, tx: 0, ty: 0 });
    expect((crop.w * srcW) / (crop.h * srcH)).toBeCloseTo(BANNER_ASPECT, 9);
  });

  it('maps zoom 1 without translation to the centered crop', () => {
    for (const [, srcW, srcH] of SOURCES) {
      expectCropClose(transformToCrop({ ...geometry(srcW, srcH), zoom: 1, tx: 0, ty: 0 }), centeredCrop(srcW, srcH));
    }
  });
});

describe('clampTranslation', () => {
  it('keeps the frame covered at zoom 1 for a landscape source', () => {
    const frame = geometry(1920, 1080);
    const { tx, ty } = clampTranslation({ ...frame, zoom: 1, tx: 10_000, ty: -10_000 });
    const crop = transformToCrop({ ...frame, zoom: 1, tx, ty });
    expect(ty).toBeCloseTo(0, 12);
    expect(crop.x).toBeCloseTo(0, 9);
    expect(crop.y).toBeCloseTo(0, 9);
  });

  it('lets a zoomed image reach every edge and no further', () => {
    const frame = geometry(1920, 1080);
    const clamped = clampTranslation({ ...frame, zoom: 2, tx: -10_000, ty: -10_000 });
    const crop = transformToCrop({ ...frame, ...clamped });
    expect(crop.x + crop.w).toBeCloseTo(1, 9);
    expect(crop.y + crop.h).toBeCloseTo(1, 9);
  });

  it('leaves a translation inside the bounds untouched', () => {
    const transform = { zoom: 2, tx: 12, ty: -8 };
    expect(clampTranslation({ ...geometry(1920, 1080), ...transform })).toEqual(transform);
  });
});

describe('centeredCrop', () => {
  it('uses the full height of a landscape source', () => {
    const crop = centeredCrop(1920, 1080);
    expect(crop.h).toBe(1);
    expect(crop.y).toBe(0);
    expect(crop.w).toBeCloseTo((1080 * BANNER_ASPECT) / 1920, 12);
    expect(crop.x).toBeCloseTo((1 - crop.w) / 2, 12);
  });

  it('uses the full width of a portrait source', () => {
    const crop = centeredCrop(1000, 1500);
    expect(crop.w).toBe(1);
    expect(crop.x).toBe(0);
    expect(crop.h).toBeCloseTo(1000 / (BANNER_ASPECT * 1500), 12);
    expect(crop.y).toBeCloseTo((1 - crop.h) / 2, 12);
  });

  it('covers the whole of an exact-aspect source', () => {
    expectCropClose(centeredCrop(1170, 1050), { x: 0, y: 0, w: 1, h: 1 });
  });
});

describe('maxZoom', () => {
  it('stops before the source has fewer pixels than the frame', () => {
    expect(maxZoom(geometry(1920, 1080), 3)).toBeCloseTo(1080 / (FRAME_H * 3), 9);
  });

  it('never goes below 1 or above 4', () => {
    expect(maxZoom(geometry(300, 169), 3)).toBe(1);
    expect(maxZoom(geometry(7680, 4320), 1)).toBe(4);
  });
});

describe('rubberBand', () => {
  it('passes values inside the range through', () => {
    expect(rubberBand(1.7, 1, 2)).toBe(1.7);
  });

  it('never stretches more than 10% past either limit', () => {
    expect(rubberBand(100, 1, 2)).toBeLessThanOrEqual(2.2);
    expect(rubberBand(2.05, 1, 2)).toBeGreaterThan(2);
    expect(rubberBand(0, 1, 2)).toBeGreaterThan(0.9);
    expect(rubberBand(0.95, 1, 2)).toBeLessThan(1);
  });
});

describe('pickTmdbSize', () => {
  const crop = centeredCrop(1920, 1080);

  it('picks the smallest size that is not upscaled', () => {
    expect(pickTmdbSize(FRAME_W, crop, 2)).toBe('w780');
    expect(pickTmdbSize(FRAME_W, crop, 3)).toBe('w1280');
  });

  it('steps up to the original as the crop narrows', () => {
    expect(pickTmdbSize(FRAME_W, { ...crop, w: crop.w / 2 }, 3)).toBe('original');
  });
});

describe('toStoredCrop', () => {
  it('clamps float noise into the image and rounds to six decimals', () => {
    const stored = toStoredCrop({ x: -1e-17, y: 0.123456789, w: 0.6270000004, h: 1.0000000002 });
    expect(stored).toEqual({ x: 0, y: 0, w: 0.627, h: 1 });
  });

  it('keeps the crop inside the right and bottom edges', () => {
    const stored = toStoredCrop({ x: 0.3730004, y: 0, w: 0.627, h: 1 });
    expect(stored.x + stored.w).toBeLessThanOrEqual(1 + 1e-9);
  });
});

describe('cropsMatch', () => {
  const crop = { x: 0.1, y: 0.2, w: 0.5, h: 0.6 };

  it('ignores differences up to 0.0005', () => {
    expect(cropsMatch(crop, { ...crop, x: 0.1004 })).toBe(true);
  });

  it('detects larger differences', () => {
    expect(cropsMatch(crop, { ...crop, h: 0.601 })).toBe(false);
  });
});
