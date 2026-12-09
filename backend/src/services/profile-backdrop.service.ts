import { query, sqlInteger } from '../config/db';
import * as tmdbService from './tmdb.service';
import { upsertFilms } from './films.service';
import { upsertSeriesBatch } from './series.service';
import type { TmdbMovie, TmdbSeries } from '../types/tmdb.types';

export interface BackdropOption {
  tmdb_id: number;
  media_type: 'film' | 'series';
  title: string;
  backdrop_path: string;
  rating: number | null;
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

interface RatedTitleRow {
  tmdb_id: number;
  media_type: 'film' | 'series';
  title: string;
  backdrop_path: string;
  rating: string | number;
}

async function getRatedTitles(
  userId: number,
  page: number,
  limit: number,
): Promise<BackdropOptionsPage> {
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
    `SELECT tmdb_id, media_type, title, backdrop_path, rating FROM (
       SELECT f.tmdb_id       AS tmdb_id,
              'film'          AS media_type,
              f.title         AS title,
              f.backdrop_path AS backdrop_path,
              MAX(r.value)    AS rating
         FROM ratings r
         JOIN films f ON r.film_id = f.id
        WHERE r.user_id = ? AND f.backdrop_path IS NOT NULL
        GROUP BY f.tmdb_id, f.title, f.backdrop_path
       UNION ALL
       SELECT s.tmdb_id       AS tmdb_id,
              'series'        AS media_type,
              s.title         AS title,
              s.backdrop_path AS backdrop_path,
              MAX(r.value)    AS rating
         FROM ratings r
         JOIN series s ON r.series_id = s.id
        WHERE r.user_id = ? AND s.backdrop_path IS NOT NULL
        GROUP BY s.tmdb_id, s.title, s.backdrop_path
     ) picks
      ORDER BY rating DESC, title ASC
      LIMIT ? OFFSET ?`,
    [userId, userId, sqlInteger(limit), sqlInteger(offset)],
  );

  const data = rows.map<BackdropOption>((row) => ({
    tmdb_id: row.tmdb_id,
    media_type: row.media_type,
    title: row.title,
    backdrop_path: row.backdrop_path,
    rating: Number(row.rating),
  }));

  return { data, total, page, limit, has_more: offset + data.length < total };
}

function filmToOption(film: TmdbMovie): BackdropOption | null {
  if (film.backdrop_path === null) return null;
  return {
    tmdb_id: film.id,
    media_type: 'film',
    title: film.title,
    backdrop_path: film.backdrop_path,
    rating: null,
  };
}

function seriesToOption(series: TmdbSeries): BackdropOption | null {
  if (series.backdrop_path === null) return null;
  return {
    tmdb_id: series.id,
    media_type: 'series',
    title: series.name,
    backdrop_path: series.backdrop_path,
    rating: null,
  };
}

async function searchTitles(
  searchQuery: string,
  page: number,
  limit: number,
): Promise<BackdropOptionsPage> {
  const [films, series] = await Promise.all([
    tmdbService.searchFilms(searchQuery, page),
    tmdbService.searchSeries(searchQuery, page),
  ]);

  const selectableFilms = films.results.filter((f) => f.backdrop_path !== null);
  const selectableSeries = series.results.filter((s) => s.backdrop_path !== null);
  await Promise.all([upsertFilms(selectableFilms), upsertSeriesBatch(selectableSeries)]);

  const filmOptions = selectableFilms
    .map(filmToOption)
    .filter((o): o is BackdropOption => o !== null);
  const seriesOptions = selectableSeries
    .map(seriesToOption)
    .filter((o): o is BackdropOption => o !== null);

  const data: BackdropOption[] = [];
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

export async function getBackdropOptions(
  userId: number,
  params: GetBackdropOptionsParams,
): Promise<BackdropOptionsPage> {
  const searchQuery = params.q?.trim() ?? '';
  if (searchQuery.length > 0) {
    return searchTitles(searchQuery, params.page, params.limit);
  }
  return getRatedTitles(userId, params.page, params.limit);
}
