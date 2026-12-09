export type RatingSource = 'user' | 'app';

export interface SeasonSummary {
  season_number: number;
  name: string | null;
  poster_path: string | null;
  episode_count: number;
  watched_count: number;
  avg_rating: number | null;
}

export interface GridCell {
  season_number: number;
  episode_number: number;
  value: number;
}

export interface CurrentEpisodePointer {
  season_number: number;
  episode_number: number;
  still_path: string | null;
}

export interface EpisodeRatingsGrid {
  cells: GridCell[];
  currentEpisode: CurrentEpisodePointer | null;
}

export interface EpisodeListRow {
  id: number;
  episode_number: number;
  name: string | null;
  overview: string | null;
  still_path: string | null;
  air_date: string | null;
  runtime_min: number | null;
  value: number | null;
  is_logged: boolean;
}

export interface CreateEpisodeRatingPayload {
  tmdb_series_id: number;
  season_number: number;
  episode_number: number;
  value: number | null;
  watched_on?: string | null;
  is_rewatch?: boolean;
  review?: {
    body: string;
    contains_spoilers: boolean;
    backdrop_paths?: string[];
  } | null;
}
