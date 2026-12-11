import { describe, expect, it } from 'vitest';

import { embeddedPlayerHeight, YOUTUBE_PLAYER_MIN_SIZE } from './embedded-player-size.utils';

describe('embeddedPlayerHeight', () => {
  it('keeps 16:9 when that is already at least the minimum', () => {
    expect(embeddedPlayerHeight(362)).toBe(204);
    expect(embeddedPlayerHeight(390)).toBe(219);
  });

  it('raises the height to the minimum on narrower players', () => {
    expect(embeddedPlayerHeight(280)).toBe(YOUTUBE_PLAYER_MIN_SIZE);
    expect(embeddedPlayerHeight(350)).toBe(YOUTUBE_PLAYER_MIN_SIZE);
    expect(embeddedPlayerHeight(353)).toBe(YOUTUBE_PLAYER_MIN_SIZE);
  });

  it('is never below the minimum', () => {
    for (let width = 0; width <= 500; width += 7) {
      expect(embeddedPlayerHeight(width)).toBeGreaterThanOrEqual(YOUTUBE_PLAYER_MIN_SIZE);
    }
  });
});
