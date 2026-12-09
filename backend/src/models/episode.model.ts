export interface Episode {
  id: number;
  season_id: number;
  series_id: number;
  tmdb_episode_id: number;
  season_number: number;
  episode_number: number;
  name: string | null;
  overview: string | null;
  still_path: string | null;
  air_date: string | null;
  runtime_min: number | null;
  tmdb_rating: number | null;
  cached_at: string;
}

export interface EpisodeRating {
  id: number;
  user_id: number;
  episode_id: number;
  value: number | null;
  is_rewatch: boolean;
  watched_on: string | null;
  created_at: string;
  updated_at: string;
}

export interface EpisodeReview {
  id: number;
  episode_rating_id: number;
  user_id: number;
  body: string;
  contains_spoilers: boolean;
  created_at: string;
  updated_at: string;
}
