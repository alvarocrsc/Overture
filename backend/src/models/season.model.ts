export interface Season {
  id: number;
  series_id: number;
  tmdb_season_id: number;
  season_number: number;
  name: string | null;
  overview: string | null;
  poster_path: string | null;
  air_date: string | null;
  episode_count: number | null;
  cached_at: string;
}
