import type { WatchlistItemRow } from '@/src/hooks/use-watchlist';
import type { MediaType, NormalizedListItem } from '@/src/types/lists.types';

export function normalizeWatchlistItem(
  row: WatchlistItemRow,
  index: number,
): NormalizedListItem | null {
  const position = index + 1;
  const filmTmdbId = row.film_tmdb_id;
  const seriesTmdbId = row.series_tmdb_id;

  if (filmTmdbId != null) {
    const year =
      row.film_release_year != null
        ? String(row.film_release_year)
        : row.film_release_date
          ? row.film_release_date.slice(0, 4)
          : null;
    return {
      itemId: row.id,
      position,
      mediaType: 'film' satisfies MediaType,
      tmdbId: filmTmdbId,
      title: row.film_title ?? '',
      posterPath: row.film_poster,
      backdropPath: row.film_backdrop,
      overview: row.film_overview,
      year,
      directorOrCreator: row.film_director,
      runtimeOrSeasons: row.film_runtime_min,
    };
  }

  if (seriesTmdbId != null) {
    const year =
      row.series_first_air_year != null
        ? String(row.series_first_air_year)
        : row.series_first_air_date
          ? row.series_first_air_date.slice(0, 4)
          : null;
    return {
      itemId: row.id,
      position,
      mediaType: 'series' satisfies MediaType,
      tmdbId: seriesTmdbId,
      title: row.series_title ?? '',
      posterPath: row.series_poster,
      backdropPath: row.series_backdrop,
      overview: row.series_overview,
      year,
      directorOrCreator: row.series_creator,
      runtimeOrSeasons: row.series_number_of_seasons,
    };
  }

  return null;
}

export function normalizeWatchlistItems(
  rows: WatchlistItemRow[],
): NormalizedListItem[] {
  const result: NormalizedListItem[] = [];
  rows.forEach((row, index) => {
    const normalized = normalizeWatchlistItem(row, index);
    if (normalized) result.push(normalized);
  });
  return result;
}
