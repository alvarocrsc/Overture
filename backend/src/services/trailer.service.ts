import { query, execute } from '../config/db';
import { tmdbFetch } from '../config/tmdb';
import { youtubeSearch, youtubeVideoDurations } from '../config/youtube';
import { AppError } from '../utils/app-error';
import type { TmdbVideo } from '../types/tmdb.types';

export interface TrailerResult {
  key: string;
  site: 'YouTube';
  name: string;
}

interface TrailerState {
  id: number;
  title: string;
  release_year: number | null;
  trailer_key: string | null;
  is_fresh: number;
}

type TrailerMediaType = 'film' | 'series';

type TrailerSource = 'tmdb_trailer' | 'tmdb_teaser' | 'youtube_search';

interface ResolvedTrailer {
  key: string;
  source: TrailerSource;
}

// A title marked 'none' is checked again after this many days, in case TMDB
// adds a trailer later.
const RECHECK_NONE_AFTER_DAYS = 30;

const MIN_TRAILER_SECONDS = 30;
const MAX_TRAILER_SECONDS = 360;

export async function getTitleTrailer(
  mediaType: TrailerMediaType,
  tmdbId: number,
  importTitle: (tmdbId: number) => Promise<unknown>,
): Promise<TrailerResult | null> {
  const known = await readTrailerState(mediaType, tmdbId);
  if (known) return resolveTrailer(mediaType, tmdbId, known);

  await importTitle(tmdbId);
  const imported = await readTrailerState(mediaType, tmdbId);
  if (!imported) {
    throw new AppError('Title cache write failed unexpectedly', 500);
  }
  return resolveTrailer(mediaType, tmdbId, imported);
}

async function readTrailerState(
  mediaType: TrailerMediaType,
  tmdbId: number,
): Promise<TrailerState | undefined> {
  const rows =
    mediaType === 'film'
      ? await query<TrailerState>(
          `SELECT id, title, YEAR(release_date) AS release_year, trailer_key,
                  (trailer_checked_at IS NOT NULL
                   AND (trailer_source <> 'none'
                        OR trailer_checked_at > NOW() - INTERVAL ? DAY)) AS is_fresh
             FROM films
            WHERE tmdb_id = ?
            LIMIT 1`,
          [RECHECK_NONE_AFTER_DAYS, tmdbId],
        )
      : await query<TrailerState>(
          `SELECT id, title, YEAR(first_air_date) AS release_year, trailer_key,
                  (trailer_checked_at IS NOT NULL
                   AND (trailer_source <> 'none'
                        OR trailer_checked_at > NOW() - INTERVAL ? DAY)) AS is_fresh
             FROM series
            WHERE tmdb_id = ?
            LIMIT 1`,
          [RECHECK_NONE_AFTER_DAYS, tmdbId],
        );
  return rows[0];
}

async function resolveTrailer(
  mediaType: TrailerMediaType,
  tmdbId: number,
  state: TrailerState,
): Promise<TrailerResult | null> {
  if (Number(state.is_fresh) === 1) return toTrailerResult(state.trailer_key, state.title);

  const resolved = await runFallbackChain(mediaType, tmdbId, state.title, state.release_year);
  await writeTrailerCache(mediaType, state.id, resolved?.key ?? null, resolved?.source ?? 'none');
  return toTrailerResult(resolved?.key ?? null, state.title);
}

function toTrailerResult(key: string | null, title: string): TrailerResult | null {
  return key === null || key === '' ? null : { key, site: 'YouTube', name: title };
}

async function writeTrailerCache(
  mediaType: TrailerMediaType,
  localId: number,
  trailerKey: string | null,
  trailerSource: TrailerSource | 'none',
): Promise<void> {
  const params = [trailerKey, trailerSource, localId];
  if (mediaType === 'film') {
    await execute(
      `UPDATE films
          SET trailer_key = ?, trailer_source = ?, trailer_checked_at = NOW()
        WHERE id = ?`,
      params,
    );
    return;
  }
  await execute(
    `UPDATE series
        SET trailer_key = ?, trailer_source = ?, trailer_checked_at = NOW()
      WHERE id = ?`,
    params,
  );
}

async function runFallbackChain(
  mediaType: TrailerMediaType,
  tmdbId: number,
  title: string,
  year: number | null,
): Promise<ResolvedTrailer | null> {
  const videosPath = mediaType === 'film' ? `/movie/${tmdbId}/videos` : `/tv/${tmdbId}/videos`;
  const videos = await tmdbFetch<{ results: TmdbVideo[] }>(videosPath);
  const fromTmdb = pickTmdbTrailer(videos.results);
  if (fromTmdb !== null) return fromTmdb;

  const key = await searchYoutubeTrailer(title, year);
  return key === null ? null : { key, source: 'youtube_search' };
}

function pickTmdbTrailer(videos: TmdbVideo[]): ResolvedTrailer | null {
  const youtubeVideos = videos.filter((v) => v.site === 'YouTube');

  const [newestOfficialTrailer] = youtubeVideos
    .filter((v) => v.type === 'Trailer' && v.official)
    .sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime());
  if (newestOfficialTrailer) return { key: newestOfficialTrailer.key, source: 'tmdb_trailer' };

  const anyTrailer = youtubeVideos.find((v) => v.type === 'Trailer');
  if (anyTrailer) return { key: anyTrailer.key, source: 'tmdb_trailer' };

  const teaser = youtubeVideos.find((v) => v.type === 'Teaser');
  return teaser ? { key: teaser.key, source: 'tmdb_teaser' } : null;
}

async function searchYoutubeTrailer(title: string, year: number | null): Promise<string | null> {
  const searchQuery =
    year === null ? `${title} official trailer` : `${title} ${year} official trailer`;
  const { items } = await youtubeSearch(searchQuery);
  if (items.length === 0) return null;

  const durations = await youtubeVideoDurations(items.map((item) => item.id.videoId));
  const trailerLength = items.find((item) => {
    const seconds = durations.get(item.id.videoId);
    return seconds !== undefined && seconds >= MIN_TRAILER_SECONDS && seconds <= MAX_TRAILER_SECONDS;
  });
  return trailerLength?.id.videoId ?? null;
}
