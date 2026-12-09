import { executeMany, queryMany } from '../config/db';
import { AppError } from '../utils/app-error';
import { mapWithConcurrency } from '../utils/concurrency';
import { rankLogos } from '../utils/image-language';
import { logError } from '../utils/log-error';
import { getTitleImages, titleKey } from './title-images.service';
import type { TitleImages, TitleMediaType, TitleRef } from './title-images.service';
import type { TmdbImage } from '../types/tmdb.types';

export type TitleLogo = Pick<TmdbImage, 'file_path' | 'aspect_ratio' | 'iso_639_1' | 'vote_average'>;

export interface TitleArt {
  logos: TitleLogo[];
  backdrops: string[];
}

interface TitleArtRow extends TitleArt {
  media_type: TitleMediaType;
  tmdb_id: number;
}

type ArtLookup =
  | { title: TitleRef; outcome: 'resolved'; art: TitleArt }
  | { title: TitleRef; outcome: 'unavailable' };

const ART_RECHECK_DAYS = 30;

const ART_FETCH_CONCURRENCY = 5;

const TILE_BACKDROP_CANDIDATES = 10;

const NO_ART: TitleArt = { logos: [], backdrops: [] };

function bestLogoPerLanguage(logos: readonly TmdbImage[]): TitleLogo[] {
  return rankLogos(logos)
    .filter(
      (logo, index, ranked) =>
        ranked.findIndex((other) => other.iso_639_1 === logo.iso_639_1) === index,
    )
    .map((logo) => ({
      file_path: logo.file_path,
      aspect_ratio: logo.aspect_ratio,
      iso_639_1: logo.iso_639_1,
      vote_average: logo.vote_average,
    }));
}

function tileBackdrops(backdrops: readonly TmdbImage[]): string[] {
  const textFree = backdrops.filter((backdrop) => backdrop.iso_639_1 === null);
  const candidates = textFree.length > 0 ? textFree : backdrops;
  return [...candidates]
    .sort((a, b) => b.vote_average - a.vote_average)
    .slice(0, TILE_BACKDROP_CANDIDATES)
    .map((backdrop) => backdrop.file_path);
}

function titleArtFromImages(images: TitleImages): TitleArt {
  return { logos: bestLogoPerLanguage(images.logos), backdrops: tileBackdrops(images.backdrops) };
}

async function lookUpArt(title: TitleRef): Promise<ArtLookup> {
  try {
    const images = await getTitleImages(title.mediaType, title.tmdbId);
    return { title, outcome: 'resolved', art: titleArtFromImages(images) };
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    if (err.statusCode === 404) return { title, outcome: 'resolved', art: NO_ART };
    logError(`Title art lookup for ${titleKey(title)} failed:`, err.logDetail ?? err.message);
    return { title, outcome: 'unavailable' };
  }
}

async function readCachedArt(titles: readonly TitleRef[]): Promise<Map<string, TitleArt>> {
  const rows = await queryMany<TitleArtRow>(
    `SELECT media_type, tmdb_id, logos, backdrops
       FROM tmdb_title_art_cache
      WHERE checked_at >= NOW() - INTERVAL ? DAY
        AND (media_type, tmdb_id) IN (?)`,
    [ART_RECHECK_DAYS, titles.map((title) => [title.mediaType, title.tmdbId])],
  );
  return new Map(
    rows.map((row) => [
      titleKey({ mediaType: row.media_type, tmdbId: row.tmdb_id }),
      { logos: row.logos, backdrops: row.backdrops },
    ]),
  );
}

async function cacheArt(lookups: readonly ArtLookup[]): Promise<void> {
  const rows = lookups.flatMap((lookup) =>
    lookup.outcome === 'resolved'
      ? [[
          lookup.title.mediaType,
          lookup.title.tmdbId,
          JSON.stringify(lookup.art.logos),
          JSON.stringify(lookup.art.backdrops),
        ]]
      : [],
  );
  if (rows.length === 0) return;
  await executeMany(
    `INSERT INTO tmdb_title_art_cache (media_type, tmdb_id, logos, backdrops) VALUES ?
     ON DUPLICATE KEY UPDATE logos = VALUES(logos),
                             backdrops = VALUES(backdrops),
                             checked_at = NOW()`,
    [rows],
  );
}

export async function resolveTitleArt(titles: readonly TitleRef[]): Promise<Map<string, TitleArt>> {
  const unique = [...new Map(titles.map((title) => [titleKey(title), title])).values()];
  if (unique.length === 0) return new Map();

  const art = await readCachedArt(unique);
  const misses = unique.filter((title) => !art.has(titleKey(title)));
  const lookups = await mapWithConcurrency(misses, ART_FETCH_CONCURRENCY, lookUpArt);
  await cacheArt(lookups);

  for (const lookup of lookups) {
    if (lookup.outcome === 'resolved') art.set(titleKey(lookup.title), lookup.art);
  }
  return art;
}
