import { cropsMatch, toStoredCrop } from './banner-crop.utils';
import type { BannerDraft, ProfileBanner, SaveProfileBannerPayload } from '@/src/types/profile.types';

export function bannerToDraft(banner: ProfileBanner | null): BannerDraft | null {
  if (banner === null) return null;
  return {
    mediaType: banner.media_type,
    tmdbId: banner.tmdb_id,
    backdrop: { filePath: banner.file_path, width: banner.source_width, height: banner.source_height },
    crop: banner.crop,
  };
}

export function draftToPayload(draft: BannerDraft): SaveProfileBannerPayload {
  return {
    media_type: draft.mediaType,
    tmdb_id: draft.tmdbId,
    file_path: draft.backdrop.filePath,
    crop: toStoredCrop(draft.crop),
  };
}

export function draftMatchesBanner(draft: BannerDraft | null, banner: ProfileBanner | null): boolean {
  if (draft === null || banner === null) return draft === banner;
  return draft.backdrop.filePath === banner.file_path && cropsMatch(draft.crop, banner.crop);
}
