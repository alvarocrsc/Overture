import type { ListItem, NormalizedListItem } from '@/src/types/lists.types';

export function normalizeListItem(item: ListItem): NormalizedListItem | null {
  const filmTmdbId = item.film_tmdb_id;
  const seriesTmdbId = item.series_tmdb_id;

  if (filmTmdbId != null) {
    const year =
      item.film_release_year != null
        ? String(item.film_release_year)
        : item.film_release_date
          ? item.film_release_date.slice(0, 4)
          : null;
    return {
      itemId: item.id,
      position: item.position,
      mediaType: 'film',
      tmdbId: filmTmdbId,
      title: item.film_title ?? '',
      posterPath: item.film_poster,
      backdropPath: item.film_backdrop,
      overview: item.film_overview,
      year,
      directorOrCreator: item.film_director,
      runtimeOrSeasons: item.film_runtime_min,
    };
  }

  if (seriesTmdbId == null) return null;

  const year =
    item.series_first_air_year != null
      ? String(item.series_first_air_year)
      : item.series_first_air_date
        ? item.series_first_air_date.slice(0, 4)
        : null;
  return {
    itemId: item.id,
    position: item.position,
    mediaType: 'series',
    tmdbId: seriesTmdbId,
    title: item.series_title ?? '',
    posterPath: item.series_poster,
    backdropPath: item.series_backdrop,
    overview: item.series_overview,
    year,
    directorOrCreator: item.series_creator,
    runtimeOrSeasons: item.series_number_of_seasons,
  };
}

export function normalizeListItems(
  items: ListItem[],
): NormalizedListItem[] {
  const result: NormalizedListItem[] = [];
  for (const item of items) {
    const normalized = normalizeListItem(item);
    if (normalized) result.push(normalized);
  }
  return result;
}
