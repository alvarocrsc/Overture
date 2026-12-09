import * as tmdbService from './tmdb.service';
import { AppError } from '../utils/app-error';
import { createUpstreamCache } from '../utils/upstream-cache';
import type { TmdbImage } from '../types/tmdb.types';

export type TitleMediaType = 'film' | 'series';

export interface TitleRef {
  mediaType: TitleMediaType;
  tmdbId: number;
}

export interface TitleImages {
  backdrops: TmdbImage[];
  logos: TmdbImage[];
}

const TITLE_IMAGES_CACHE_BYTES = 8 * 1024 * 1024;

const TITLE_IMAGES_TTL_MS = 24 * 60 * 60 * 1000;

export function titleKey({ mediaType, tmdbId }: TitleRef): string {
  return `${mediaType}:${tmdbId}`;
}

function trimImage(image: TmdbImage): TmdbImage {
  return {
    file_path: image.file_path,
    width: image.width,
    height: image.height,
    aspect_ratio: image.aspect_ratio,
    iso_639_1: image.iso_639_1,
    vote_average: image.vote_average,
  };
}

async function loadTitleImages({ mediaType, tmdbId }: TitleRef): Promise<TitleImages> {
  const images =
    mediaType === 'film'
      ? await tmdbService.getFilmImages(tmdbId)
      : await tmdbService.getSeriesImages(tmdbId);
  return {
    backdrops: images.backdrops.map(trimImage),
    logos: images.logos.map(trimImage),
  };
}

const titleImages = createUpstreamCache<TitleRef, TitleImages>({
  name: 'TMDB title images',
  maxBytes: TITLE_IMAGES_CACHE_BYTES,
  keyOf: titleKey,
  ttlMsOf: () => TITLE_IMAGES_TTL_MS,
  load: loadTitleImages,
});

export function getTitleImages(mediaType: TitleMediaType, tmdbId: number): Promise<TitleImages> {
  return titleImages({ mediaType, tmdbId });
}

export async function findTitleBackdrop(
  mediaType: TitleMediaType,
  tmdbId: number,
  filePath: string,
): Promise<TmdbImage | null> {
  try {
    const images = await getTitleImages(mediaType, tmdbId);
    return images.backdrops.find((backdrop) => backdrop.file_path === filePath) ?? null;
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) return null;
    throw err;
  }
}
