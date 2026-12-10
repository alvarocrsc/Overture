import { query, sqlInteger } from '../config/db';
import * as tmdbService from './tmdb.service';
import { upsertFilms } from './films.service';
import { upsertSeriesBatch } from './series.service';
import { resolveTitleArt } from './title-art.service';
import { getTitleImages, titleKey } from './title-images.service';
import type { TitleMediaType, TitleRef } from './title-images.service';
import { inLanguages, pickTitleLogo, titleLanguageOrder } from '../utils/image-language';
import type { TmdbImage, TmdbMovie, TmdbSeries } from '../types/tmdb.types';

export interface BackdropOption {
  tmdb_id: number;
  media_type: TitleMediaType;
  title: string;
  backdrop_path: string;
  rating: number | null;
  logo_path: string | null;
  logo_aspect_ratio: number | null;
  backdrop_candidates: string[];
}

interface TitleOption extends Omit<BackdropOption, 'logo_path' | 'logo_aspect_ratio' | 'backdrop_candidates'> {
  original_language: string | null;
}

export interface TitleBackdrop {
  file_path: string;
  width: number;
  height: number;
  aspect_ratio: number;
  has_text: boolean;
}

export interface BackdropOptionsPage {
  data: BackdropOption[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

export interface GetBackdropOptionsParams {
  q?: string | undefined;
  page: number;
  limit: number;
}

interface TitleOptionsPage extends Omit<BackdropOptionsPage, 'data'> {
  data: TitleOption[];
}

interface RatedTitleRow {
  tmdb_id: number;
  media_type: TitleMediaType;
  title: string;
  backdrop_path: string;
  original_language: string | null;
  rating: string | number;
}

interface OriginalLanguageRow {
  original_language: string | null;
}

async function getRatedTitles(
  userId: number,
  page: number,
  limit: number,
): Promise<TitleOptionsPage> {
  const offset = (page - 1) * limit;

  const [countRow] = await query<{ total: number }>(
    `SELECT COUNT(*) AS total FROM (
       SELECT f.tmdb_id
         FROM ratings r
         JOIN films f ON r.film_id = f.id
        WHERE r.user_id = ? AND f.backdrop_path IS NOT NULL
        GROUP BY f.tmdb_id
       UNION ALL
       SELECT s.tmdb_id
         FROM ratings r
         JOIN series s ON r.series_id = s.id
        WHERE r.user_id = ? AND s.backdrop_path IS NOT NULL
        GROUP BY s.tmdb_id
     ) t`,
    [userId, userId],
  );
  const total = countRow.total;

  const rows = await query<RatedTitleRow>(
    `SELECT tmdb_id, media_type, title, backdrop_path, original_language, rating FROM (
       SELECT f.tmdb_id           AS tmdb_id,
              'film'              AS media_type,
              f.title             AS title,
              f.backdrop_path     AS backdrop_path,
              f.original_language AS original_language,
              MAX(r.value)        AS rating
         FROM ratings r
         JOIN films f ON r.film_id = f.id
        WHERE r.user_id = ? AND f.backdrop_path IS NOT NULL
        GROUP BY f.tmdb_id, f.title, f.backdrop_path, f.original_language
       UNION ALL
       SELECT s.tmdb_id           AS tmdb_id,
              'series'            AS media_type,
              s.title             AS title,
              s.backdrop_path     AS backdrop_path,
              s.original_language AS original_language,
              MAX(r.value)        AS rating
         FROM ratings r
         JOIN series s ON r.series_id = s.id
        WHERE r.user_id = ? AND s.backdrop_path IS NOT NULL
        GROUP BY s.tmdb_id, s.title, s.backdrop_path, s.original_language
     ) picks
      ORDER BY rating DESC, title ASC, media_type ASC, tmdb_id ASC
      LIMIT ? OFFSET ?`,
    [userId, userId, sqlInteger(limit), sqlInteger(offset)],
  );

  const data = rows.map<TitleOption>((row) => ({
    tmdb_id: row.tmdb_id,
    media_type: row.media_type,
    title: row.title,
    backdrop_path: row.backdrop_path,
    original_language: row.original_language,
    rating: Number(row.rating),
  }));

  return { data, total, page, limit, has_more: offset + data.length < total };
}

function filmToOption(film: TmdbMovie): TitleOption | null {
  if (film.backdrop_path === null) return null;
  return {
    tmdb_id: film.id,
    media_type: 'film',
    title: film.title,
    backdrop_path: film.backdrop_path,
    original_language: film.original_language,
    rating: null,
  };
}

function seriesToOption(series: TmdbSeries): TitleOption | null {
  if (series.backdrop_path === null) return null;
  return {
    tmdb_id: series.id,
    media_type: 'series',
    title: series.name,
    backdrop_path: series.backdrop_path,
    original_language: series.original_language,
    rating: null,
  };
}

async function searchTitles(
  searchQuery: string,
  page: number,
  limit: number,
): Promise<TitleOptionsPage> {
  const [films, series] = await Promise.all([
    tmdbService.searchFilms(searchQuery, page),
    tmdbService.searchSeries(searchQuery, page),
  ]);

  const selectableFilms = films.results.filter((f) => f.backdrop_path !== null);
  const selectableSeries = series.results.filter((s) => s.backdrop_path !== null);
  await Promise.all([upsertFilms(selectableFilms), upsertSeriesBatch(selectableSeries)]);

  const filmOptions = selectableFilms
    .map(filmToOption)
    .filter((o): o is TitleOption => o !== null);
  const seriesOptions = selectableSeries
    .map(seriesToOption)
    .filter((o): o is TitleOption => o !== null);

  const data: TitleOption[] = [];
  const longest = Math.max(filmOptions.length, seriesOptions.length);
  for (let i = 0; i < longest; i++) {
    const film = filmOptions[i];
    const show = seriesOptions[i];
    if (film) data.push(film);
    if (show) data.push(show);
  }

  return {
    data,
    total: films.total_results + series.total_results,
    page,
    limit,
    has_more: page < Math.max(films.total_pages, series.total_pages),
  };
}

function optionTitle(option: Pick<TitleOption, 'media_type' | 'tmdb_id'>): TitleRef {
  return { mediaType: option.media_type, tmdbId: option.tmdb_id };
}

async function withTitleArt(page: TitleOptionsPage): Promise<BackdropOptionsPage> {
  const art = await resolveTitleArt(page.data.map(optionTitle));
  const data = page.data.map<BackdropOption>(({ original_language, ...option }) => {
    const titleArt = art.get(titleKey(optionTitle(option)));
    const logo = titleArt ? pickTitleLogo(titleArt.logos, titleLanguageOrder(original_language)) : null;
    return {
      ...option,
      logo_path: logo?.file_path ?? null,
      logo_aspect_ratio: logo?.aspect_ratio ?? null,
      backdrop_candidates: titleArt?.backdrops ?? [],
    };
  });
  return { ...page, data };
}

export async function getBackdropOptions(
  userId: number,
  params: GetBackdropOptionsParams,
): Promise<BackdropOptionsPage> {
  const searchQuery = params.q?.trim() ?? '';
  const titles =
    searchQuery.length > 0
      ? await searchTitles(searchQuery, params.page, params.limit)
      : await getRatedTitles(userId, params.page, params.limit);
  return withTitleArt(titles);
}

function backdropOrder(a: TmdbImage, b: TmdbImage): number {
  const textRank = Number(a.iso_639_1 !== null) - Number(b.iso_639_1 !== null);
  return textRank || b.vote_average - a.vote_average;
}

async function getOriginalLanguage(mediaType: TitleMediaType, tmdbId: number): Promise<string | null> {
  const [row] =
    mediaType === 'film'
      ? await query<OriginalLanguageRow>('SELECT original_language FROM films WHERE tmdb_id = ?', [tmdbId])
      : await query<OriginalLanguageRow>('SELECT original_language FROM series WHERE tmdb_id = ?', [tmdbId]);
  return row?.original_language ?? null;
}

export async function getTitleBackdrops(
  mediaType: TitleMediaType,
  tmdbId: number,
): Promise<TitleBackdrop[]> {
  const [{ backdrops }, originalLanguage] = await Promise.all([
    getTitleImages(mediaType, tmdbId),
    getOriginalLanguage(mediaType, tmdbId),
  ]);
  const titleBackdrops = inLanguages(backdrops, titleLanguageOrder(originalLanguage));
  return titleBackdrops.sort(backdropOrder).map((backdrop) => ({
    file_path: backdrop.file_path,
    width: backdrop.width,
    height: backdrop.height,
    aspect_ratio: backdrop.aspect_ratio,
    has_text: backdrop.iso_639_1 !== null,
  }));
}
