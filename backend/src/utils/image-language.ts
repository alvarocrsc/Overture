import type { TmdbImage, TmdbImageResult } from '../types/tmdb.types';

export type ImageLanguage = string | null;

type LanguageTagged = Pick<TmdbImage, 'iso_639_1'>;

type RankableLogo = Pick<TmdbImage, 'file_path' | 'iso_639_1' | 'vote_average'>;

const ENGLISH = 'en';

export function titleLanguageOrder(originalLanguage: string | null): ImageLanguage[] {
  const original: ImageLanguage[] = originalLanguage === null ? [] : [originalLanguage];
  return [...new Set<ImageLanguage>([...original, ENGLISH, null])];
}

export function inLanguages<T extends LanguageTagged>(
  images: readonly T[],
  order: readonly ImageLanguage[],
): T[] {
  return images.filter((image) => order.includes(image.iso_639_1));
}

export function rankLogos<T extends RankableLogo>(logos: readonly T[]): T[] {
  return logos
    .filter((logo) => logo.file_path.toLowerCase().endsWith('.png'))
    .sort((a, b) => b.vote_average - a.vote_average);
}

export function pickTitleLogo<T extends RankableLogo>(
  logos: readonly T[],
  order: readonly ImageLanguage[],
): T | null {
  const ranked = rankLogos(logos);
  const preferred = order.flatMap((language) => ranked.filter((logo) => logo.iso_639_1 === language));
  return preferred[0] ?? ranked[0] ?? null;
}

export interface TitleLanguageImages {
  titledBackdrops: TmdbImage[];
  cleanBackdrops: TmdbImage[];
  posters: TmdbImage[];
  logo: TmdbImage | null;
}

export function inTitleLanguages(
  images: TmdbImageResult,
  originalLanguage: string | null,
): TitleLanguageImages {
  const order = titleLanguageOrder(originalLanguage);
  const backdrops = inLanguages(images.backdrops, order);
  return {
    titledBackdrops: backdrops.filter((backdrop) => backdrop.iso_639_1 !== null),
    cleanBackdrops: backdrops.filter((backdrop) => backdrop.iso_639_1 === null),
    posters: inLanguages(images.posters, order),
    logo: pickTitleLogo(images.logos, order),
  };
}
