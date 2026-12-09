export interface TmdbImage {
  file_path: string;
  width: number;
  height: number;
  iso_639_1: string | null;
  vote_average: number;
}

export interface Genre {
  id: number;
  name: string;
}

export interface FilmDetail {
  id: number;
  tmdb_id: number;
  title: string;
  original_title: string | null;
  tagline: string | null;
  overview: string | null;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string | null;
  runtime_min: number | null;
  original_language: string | null;
  tmdb_rating: number | null;
  tmdb_popularity: number | null;
  cached_at: string;
  genres: Genre[];
  director: string | null;
  custom_poster_path: string | null;
  custom_backdrop_path: string | null;
  is_logged: boolean;
  is_in_watchlist: boolean;
  watchlist_id: number | null;
  is_liked: boolean;
  user_rating: number | null;
  user_log_count: number;
}

export interface FilmImages {
  titledBackdrops: TmdbImage[];
  cleanBackdrops: TmdbImage[];
  posters: TmdbImage[];
  logo: TmdbImage | null;
}

export interface FilmDistributionBin {
  value: number;
  count: number;
}

export interface FilmDistribution {
  distribution: FilmDistributionBin[];
  average: number | null;
}

export interface FilmCastMember {
  person_tmdb_id: number;
  person_name: string;
  character_name: string | null;
  cast_order: number | null;
  profile_path: string | null;
  popularity: number | null;
}

export interface FilmDirector {
  person_tmdb_id: number;
  person_name: string;
  profile_path: string | null;
  popularity: number | null;
}

export interface FilmCrewMember {
  person_tmdb_id: number;
  person_name: string;
  job: string;
  department: string;
  profile_path: string | null;
  popularity: number | null;
}

export interface FilmCredits {
  directors: FilmDirector[];
  cast: FilmCastMember[];
  crew: FilmCrewMember[];
}

export interface FilmWatchedByRow {
  user_id: number;
  username: string;
  avatar_url: string | null;
  rating: number | null;
  is_rewatch: boolean;
  has_review: boolean;
  review_id: number | null;
}

export interface FilmWatchlistedByRow {
  user_id: number;
  username: string;
  avatar_url: string | null;
}

export interface FilmDisplayPrefs {
  custom_poster_path: string | null;
  custom_backdrop_path: string | null;
}
