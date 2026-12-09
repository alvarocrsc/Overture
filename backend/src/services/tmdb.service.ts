import { tmdbFetch } from '../config/tmdb';
import type {
  TmdbMovie,
  TmdbMovieDetail,
  TmdbImageResult,
  TmdbCreditsResult,
  TmdbAggregateCreditsResult,
  TmdbSeries,
  TmdbSeriesDetail,
  TmdbVideo,
} from '../types/tmdb.types';

interface TmdbPagedResponse<T> {
  results: T[];
  page: number;
  total_results: number;
  total_pages: number;
}

export async function getTrendingFilms(
  page: number,
): Promise<{ results: TmdbMovie[]; total_pages: number }> {
  const data = await tmdbFetch<TmdbPagedResponse<TmdbMovie>>('/trending/movie/week', {
    page: String(page),
  });
  return { results: data.results, total_pages: data.total_pages };
}

export async function getTopRatedFilms(
  page: number,
): Promise<{ results: TmdbMovie[]; total_pages: number }> {
  const data = await tmdbFetch<TmdbPagedResponse<TmdbMovie>>('/movie/top_rated', {
    page: String(page),
  });
  return { results: data.results, total_pages: data.total_pages };
}

export async function getNewReleases(): Promise<TmdbMovie[]> {
  const data = await tmdbFetch<TmdbPagedResponse<TmdbMovie>>('/movie/now_playing');
  return data.results;
}

export async function searchFilms(
  searchQuery: string,
  page: number,
): Promise<{ results: TmdbMovie[]; total_pages: number; total_results: number }> {
  const data = await tmdbFetch<TmdbPagedResponse<TmdbMovie>>('/search/movie', {
    query: searchQuery,
    page: String(page),
  });
  return {
    results: data.results,
    total_pages: data.total_pages,
    total_results: data.total_results,
  };
}

export async function getFilmById(tmdbId: number): Promise<TmdbMovieDetail> {
  return tmdbFetch<TmdbMovieDetail>(`/movie/${tmdbId}`);
}

export async function getFilmImages(tmdbId: number): Promise<TmdbImageResult> {
  return tmdbFetch<TmdbImageResult>(`/movie/${tmdbId}/images`, {
    include_image_language: 'en,null',
  });
}

export async function getFilmCredits(tmdbId: number): Promise<TmdbCreditsResult> {
  return tmdbFetch<TmdbCreditsResult>(`/movie/${tmdbId}/credits`);
}

export async function getFilmVideos(tmdbId: number): Promise<TmdbVideo[]> {
  const data = await tmdbFetch<{ results: TmdbVideo[] }>(`/movie/${tmdbId}/videos`);
  return data.results;
}

export async function getTrendingSeries(): Promise<TmdbSeries[]> {
  const data = await tmdbFetch<TmdbPagedResponse<TmdbSeries>>('/trending/tv/week');
  return data.results;
}

export async function getNewSeries(): Promise<TmdbSeries[]> {
  const data = await tmdbFetch<TmdbPagedResponse<TmdbSeries>>('/tv/on_the_air');
  return data.results;
}

export async function searchSeries(
  searchQuery: string,
  page = 1,
): Promise<{ results: TmdbSeries[]; total_pages: number; total_results: number }> {
  const data = await tmdbFetch<TmdbPagedResponse<TmdbSeries>>('/search/tv', {
    query: searchQuery,
    page: String(page),
  });
  return {
    results: data.results,
    total_pages: data.total_pages,
    total_results: data.total_results,
  };
}

export async function getSeriesById(tmdbId: number): Promise<TmdbSeriesDetail> {
  return tmdbFetch<TmdbSeriesDetail>(`/tv/${tmdbId}`);
}

export async function getSeriesImages(tmdbId: number): Promise<TmdbImageResult> {
  return tmdbFetch<TmdbImageResult>(`/tv/${tmdbId}/images`, {
    include_image_language: 'en,null',
  });
}

export async function getSeriesAggregateCredits(
  tmdbId: number,
): Promise<TmdbAggregateCreditsResult> {
  return tmdbFetch<TmdbAggregateCreditsResult>(`/tv/${tmdbId}/aggregate_credits`);
}
