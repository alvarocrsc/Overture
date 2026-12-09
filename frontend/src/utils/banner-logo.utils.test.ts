import { describe, expect, it } from 'vitest';

import { equalAreaLogoSize } from './banner-logo.utils';

describe('equalAreaLogoSize', () => {
  it('reproduces the Figma size of a logo inside the caps', () => {
    const size = equalAreaLogoSize(100 / 21, 1);
    expect(size.width).toBeCloseTo(100, 6);
    expect(size.height).toBeCloseTo(21, 6);
  });

  it('caps a very wide logo at 124 pt', () => {
    const lostHighway = equalAreaLogoSize(123.283 / 15, 1);
    expect(lostHighway.width).toBeCloseTo(124, 6);
    expect(lostHighway.height).toBeCloseTo(15.09, 2);
    expect(equalAreaLogoSize(111 / 6, 1).width).toBeCloseTo(124, 6);
  });

  it('caps a tall logo at 40 pt', () => {
    expect(equalAreaLogoSize(0.5, 1).height).toBeCloseTo(40, 6);
  });

  it('scales with the tile', () => {
    const size = equalAreaLogoSize(100 / 21, 1.1);
    expect(size.width).toBeCloseTo(110, 6);
    expect(size.height).toBeCloseTo(23.1, 6);
  });
});
