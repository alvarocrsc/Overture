import { describe, expect, it } from 'vitest';

import { isBoxFullyClear } from './viewport-visibility.utils';

const BAND = { top: 47, bottom: 755, left: 0, right: 390 };
const CARD = { x: 20, y: 300, width: 350, height: 186 };

describe('isBoxFullyClear', () => {
  it('accepts a player fully inside the band', () => {
    expect(isBoxFullyClear(CARD, BAND)).toBe(true);
  });

  it('accepts a player touching the band edges exactly', () => {
    expect(isBoxFullyClear({ x: 0, y: 47, width: 390, height: 708 }, BAND)).toBe(true);
  });

  it('absorbs subpixel layout rounding', () => {
    expect(isBoxFullyClear({ ...CARD, y: 46.7 }, BAND)).toBe(true);
    expect(isBoxFullyClear({ ...CARD, y: 755 - 186 + 0.3 }, BAND)).toBe(true);
  });

  it('rejects a player one point under the tab bar', () => {
    expect(isBoxFullyClear({ ...CARD, y: 755 - 186 + 1 }, BAND)).toBe(false);
  });

  it('rejects a player one point under the status bar', () => {
    expect(isBoxFullyClear({ ...CARD, y: 46 }, BAND)).toBe(false);
  });

  it('rejects a player swiped partly off either side', () => {
    expect(isBoxFullyClear({ ...CARD, x: -1 }, BAND)).toBe(false);
    expect(isBoxFullyClear({ ...CARD, x: 41 }, BAND)).toBe(false);
  });

  it('rejects a player with no size yet', () => {
    expect(isBoxFullyClear({ x: 20, y: 300, width: 0, height: 0 }, BAND)).toBe(false);
  });
});
