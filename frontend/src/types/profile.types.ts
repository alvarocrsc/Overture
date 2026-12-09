export type RatingFormat = 'stars' | 'numeric';

export interface UserProfile {
  id: number;
  username: string;
  name: string;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  accent_color: string;
  profile_backdrop_tmdb_id: number | null;
  profile_backdrop_media_type: 'film' | 'series' | null;
  profile_backdrop_path: string | null;
  film_rating_format: RatingFormat;
  series_rating_format: RatingFormat;
  followers_count: number;
  following_count: number;
  films_count: number;
  series_count: number;
  watchlist_count: number;
  reviews_count: number;
  lists_count: number;
  diary_count: number;
  diary_this_year: number;
  films_this_year: number;
  series_this_year: number;
  is_following?: boolean;
}

export interface BackdropOption {
  tmdb_id: number;
  media_type: 'film' | 'series';
  title: string;
  backdrop_path: string;
  rating: number | null;
}

export interface UserFavorite {
  position: 1 | 2 | 3 | 4;
  film_id: number | null;
  series_id: number | null;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  media_type: 'film' | 'series';
}

export interface RecentActivityItem {
  id: number;
  rating_value: number;
  is_rewatch: boolean;
  watched_on: string;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  media_type: 'film' | 'series';
  review_id?: number | null;
}
