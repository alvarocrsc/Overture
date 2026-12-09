export type LogEntrySource = 'review' | 'rating';

export interface ReviewBackdrop {
  url: string;
  position: number;
}

export interface LogEntryDetail {
  id: number | null;
  rating_id: number;
  user_id: number;
  username: string;
  avatar_url: string | null;
  value: number;
  body: string;
  contains_spoilers: boolean;
  liked_title: boolean;
  likes_count: number;
  created_at: string;
  updated_at: string;
  watched_on: string | null;
  is_rewatch: boolean;
  is_liked: boolean;
  film_tmdb_id: number | null;
  film_title: string | null;
  film_poster: string | null;
  film_backdrop_path: string | null;
  film_year: string | null;
  film_director: string | null;
  series_tmdb_id: number | null;
  series_title: string | null;
  series_poster: string | null;
  series_backdrop_path: string | null;
  series_year: string | null;
  series_creator: string | null;
  backdrops: ReviewBackdrop[];
}
