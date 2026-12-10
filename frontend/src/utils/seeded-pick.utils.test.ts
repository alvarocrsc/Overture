import { describe, expect, it } from 'vitest';

import { seededPick } from './seeded-pick.utils';

const CANDIDATES = ['/a.jpg', '/b.jpg', '/c.jpg'];
const SEEDS = Array.from({ length: 300 }, (_, index) => 1_765_000_000_000 + index);

describe('seededPick', () => {
  it('returns the same item for the same seed and key', () => {
    const first = seededPick(CANDIDATES, 1_765_000_000_123, 'film-550');
    const again = seededPick(CANDIDATES, 1_765_000_000_123, 'film-550');
    expect(again).toBe(first);
  });

  it('returns undefined for an empty list', () => {
    expect(seededPick([], 42, 'film-550')).toBeUndefined();
  });

  it('always returns one of the items', () => {
    for (const seed of SEEDS) {
      expect(CANDIDATES).toContain(seededPick(CANDIDATES, seed, 'series-1396'));
    }
  });

  it('reaches every item across visits', () => {
    for (const items of [CANDIDATES, CANDIDATES.slice(0, 2)]) {
      const picked = new Set(SEEDS.map((seed) => seededPick(items, seed, 'film-1422041')));
      expect(picked.size).toBe(items.length);
    }
  });

  it('picks independently for different titles in one visit', () => {
    const keys = Array.from({ length: 40 }, (_, index) => `film-${index + 1}`);
    const picked = new Set(keys.map((key) => seededPick(CANDIDATES.slice(0, 2), 1_765_000_000_000, key)));
    expect(picked.size).toBe(2);
  });
});
