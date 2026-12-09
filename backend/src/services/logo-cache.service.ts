import { executeMany, queryMany } from '../config/db';
import { AppError } from '../utils/app-error';
import { mapWithConcurrency } from '../utils/concurrency';
import { logError } from '../utils/log-error';
import { getTitleImages, titleKey } from './title-images.service';
import type { TitleMediaType, TitleRef } from './title-images.service';
import type { TmdbImage } from '../types/tmdb.types';

export interface TitleLogo {
  path: string;
  aspectRatio: number;
}

interface LogoCacheRow {
  media_type: TitleMediaType;
  tmdb_id: number;
  logo_path: string | null;
  logo_aspect_ratio: string | null;
}

type LogoLookup =
  | { title: TitleRef; outcome: 'resolved'; logo: TitleLogo | null }
  | { title: TitleRef; outcome: 'unavailable' };

const LOGO_RECHECK_DAYS = 30;

const LOGO_FETCH_CONCURRENCY = 5;

const LOGO_LANGUAGE_PREFERENCE: ReadonlyArray<string | null> = ['en', null];

function languageRank(language: string | null): number {
  const rank = LOGO_LANGUAGE_PREFERENCE.indexOf(language);
  return rank === -1 ? LOGO_LANGUAGE_PREFERENCE.length : rank;
}

export function pickLogo(logos: readonly TmdbImage[]): TitleLogo | null {
  const best = logos
    .filter((logo) => logo.file_path.toLowerCase().endsWith('.png'))
    .sort(
      (a, b) =>
        languageRank(a.iso_639_1) - languageRank(b.iso_639_1) || b.vote_average - a.vote_average,
    )
    .at(0);
  return best === undefined ? null : { path: best.file_path, aspectRatio: best.aspect_ratio };
}

function rowToLogo(row: LogoCacheRow): TitleLogo | null {
  if (row.logo_path === null || row.logo_aspect_ratio === null) return null;
  return { path: row.logo_path, aspectRatio: Number(row.logo_aspect_ratio) };
}

async function lookUpLogo(title: TitleRef): Promise<LogoLookup> {
  try {
    const images = await getTitleImages(title.mediaType, title.tmdbId);
    return { title, outcome: 'resolved', logo: pickLogo(images.logos) };
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    if (err.statusCode === 404) return { title, outcome: 'resolved', logo: null };
    logError(`Logo lookup for ${titleKey(title)} failed:`, err.logDetail ?? err.message);
    return { title, outcome: 'unavailable' };
  }
}

async function readCachedLogos(titles: readonly TitleRef[]): Promise<Map<string, TitleLogo | null>> {
  const rows = await queryMany<LogoCacheRow>(
    `SELECT media_type, tmdb_id, logo_path, logo_aspect_ratio
       FROM tmdb_logo_cache
      WHERE checked_at >= NOW() - INTERVAL ? DAY
        AND (media_type, tmdb_id) IN (?)`,
    [LOGO_RECHECK_DAYS, titles.map((title) => [title.mediaType, title.tmdbId])],
  );
  return new Map(
    rows.map((row) => [titleKey({ mediaType: row.media_type, tmdbId: row.tmdb_id }), rowToLogo(row)]),
  );
}

async function cacheLogos(lookups: readonly LogoLookup[]): Promise<void> {
  const rows = lookups.flatMap((lookup) =>
    lookup.outcome === 'resolved'
      ? [[lookup.title.mediaType, lookup.title.tmdbId, lookup.logo?.path ?? null, lookup.logo?.aspectRatio ?? null]]
      : [],
  );
  if (rows.length === 0) return;
  await executeMany(
    `INSERT INTO tmdb_logo_cache (media_type, tmdb_id, logo_path, logo_aspect_ratio) VALUES ?
     ON DUPLICATE KEY UPDATE logo_path = VALUES(logo_path),
                             logo_aspect_ratio = VALUES(logo_aspect_ratio),
                             checked_at = NOW()`,
    [rows],
  );
}

export async function resolveLogos(titles: readonly TitleRef[]): Promise<Map<string, TitleLogo | null>> {
  const unique = [...new Map(titles.map((title) => [titleKey(title), title])).values()];
  if (unique.length === 0) return new Map();

  const logos = await readCachedLogos(unique);
  const misses = unique.filter((title) => !logos.has(titleKey(title)));
  const lookups = await mapWithConcurrency(misses, LOGO_FETCH_CONCURRENCY, lookUpLogo);
  await cacheLogos(lookups);

  for (const lookup of lookups) {
    logos.set(titleKey(lookup.title), lookup.outcome === 'resolved' ? lookup.logo : null);
  }
  return logos;
}
