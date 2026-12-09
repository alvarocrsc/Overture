export interface TmdbMovie {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  runtime: number | null;
  original_language: string;
  vote_average: number;
  popularity: number;
}

export interface TmdbMovieDetail extends TmdbMovie {
  genres: Array<{ id: number; name: string }>;
  runtime: number;
  tagline: string;
}

export interface TmdbImage {
  file_path: string;
  width: number;
  height: number;
  aspect_ratio: number;
  iso_639_1: string | null;
  vote_average: number;
}

export interface TmdbImageResult {
  backdrops: TmdbImage[];
  posters: TmdbImage[];
  logos: TmdbImage[];
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
  popularity: number;
}

export interface TmdbCrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
  popularity: number;
}

export interface TmdbCreditsResult {
  cast: TmdbCastMember[];
  crew: TmdbCrewMember[];
}

export interface TmdbSeries {
  id: number;
  name: string;
  original_name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date: string;
  episode_run_time: number[] | undefined;
  original_language: string;
  vote_average: number;
  popularity: number;
}

export interface TmdbSeasonSummary {
  id: number;
  season_number: number;
  name: string;
  overview: string;
  poster_path: string | null;
  air_date: string | null;
  episode_count: number;
}

export interface TmdbEpisode {
  id: number;
  episode_number: number;
  name: string;
  overview: string;
  still_path: string | null;
  air_date: string | null;
  runtime: number | null;
  vote_average: number;
}

export interface TmdbSeasonDetail {
  id: number;
  season_number: number;
  episodes: TmdbEpisode[];
}

export interface TmdbSeriesDetail extends TmdbSeries {
  genres: Array<{ id: number; name: string }>;
  last_air_date: string | null;
  number_of_seasons: number;
  number_of_episodes: number;
  seasons?: TmdbSeasonSummary[];
  status: string;
  created_by?: Array<{
    id: number;
    name: string;
    profile_path: string | null;
  }>;
}

export type TmdbSeriesImageResult = TmdbImageResult;

export type TmdbSeriesCastMember = TmdbCastMember;

export type TmdbSeriesCrewMember = TmdbCrewMember;

export type TmdbSeriesCreditsResult = TmdbCreditsResult;

export interface TmdbAggregateCastMember {
  id: number;
  name: string;
  profile_path: string | null;
  order: number;
  popularity: number;
  roles: Array<{
    character: string;
    episode_count: number;
  }>;
  total_episode_count: number;
}

export interface TmdbAggregateCrewMember {
  id: number;
  name: string;
  profile_path: string | null;
  department: string;
  popularity: number;
  jobs: Array<{
    job: string;
    episode_count: number;
  }>;
  total_episode_count: number;
}

export interface TmdbAggregateCreditsResult {
  cast: TmdbAggregateCastMember[];
  crew: TmdbAggregateCrewMember[];
}

export interface TmdbSearchResponse {
  results: TmdbMovie[];
  total_results: number;
  total_pages: number;
}

export interface TmdbTvSearchResponse {
  results: TmdbSeries[];
  total_results: number;
  total_pages: number;
}

export interface TmdbPerson {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string;
  popularity: number;
  known_for: Array<{ title?: string; name?: string; media_type: string }>;
}

export interface TmdbPersonSearchResponse {
  results: TmdbPerson[];
  total_results: number;
  total_pages: number;
}

export interface TmdbVideo {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
  published_at: string;
}
