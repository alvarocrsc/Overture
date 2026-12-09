import { describe, expect, it } from 'vitest';

import { bannerToDraft, draftMatchesBanner, draftToPayload } from './banner-draft.utils';
import type { BannerDraft, ProfileBanner } from '@/src/types/profile.types';

const SAVED: ProfileBanner = {
  media_type: 'film',
  tmdb_id: 550,
  file_path: '/backdrop.jpg',
  source_width: 1920,
  source_height: 1080,
  crop: { x: 0.2, y: 0, w: 0.626786, h: 1 },
};

function savedDraft(): BannerDraft {
  const draft = bannerToDraft(SAVED);
  if (draft === null) throw new Error('A saved banner always has a draft');
  return draft;
}

describe('draftMatchesBanner', () => {
  it('treats the saved banner as unchanged', () => {
    expect(draftMatchesBanner(bannerToDraft(SAVED), SAVED)).toBe(true);
  });

  it('ignores float noise in the crop', () => {
    const draft = savedDraft();
    expect(draftMatchesBanner({ ...draft, crop: { ...draft.crop, x: 0.2004 } }, SAVED)).toBe(true);
    expect(draftMatchesBanner({ ...draft, crop: { ...draft.crop, x: 0.201 } }, SAVED)).toBe(false);
  });

  it('detects another backdrop or a removal', () => {
    const draft = savedDraft();
    expect(draftMatchesBanner({ ...draft, backdrop: { ...draft.backdrop, filePath: '/other.jpg' } }, SAVED)).toBe(false);
    expect(draftMatchesBanner(null, SAVED)).toBe(false);
    expect(draftMatchesBanner(draft, null)).toBe(false);
    expect(draftMatchesBanner(null, null)).toBe(true);
  });
});

describe('draftToPayload', () => {
  it('sends the stored form of the crop and no image size', () => {
    const draft = savedDraft();
    const payload = draftToPayload({ ...draft, crop: { x: -1e-17, y: 0, w: 0.6267861234, h: 1 } });
    expect(payload).toEqual({
      media_type: 'film',
      tmdb_id: 550,
      file_path: '/backdrop.jpg',
      crop: { x: 0, y: 0, w: 0.626786, h: 1 },
    });
  });
});
