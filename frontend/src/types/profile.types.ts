import type { MediaType } from '@/src/types/lists.types';

export type RatingFormat = 'stars' | 'numeric';

export interface NormalizedCrop {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ProfileBanner {
  media_type: MediaType;
  tmdb_id: number;
  file_path: string;
  source_width: number;
  source_height: number;
  crop: NormalizedCrop;
}

export type SaveProfileBannerPayload = Pick<ProfileBanner, 'media_type' | 'tmdb_id' | 'file_path' | 'crop'>;

export interface BannerBackdrop {
  file_path: string;
  width: number;
  height: number;
  aspect_ratio: number;
  has_text: boolean;
}

export interface BannerSource {
  filePath: string;
  width: number;
  height: number;
}

export interface PickedTitle {
  mediaType: MediaType;
  tmdbId: number;
}

export interface BannerDraft {
  mediaType: MediaType;
  tmdbId: number;
  backdrop: BannerSource;
  crop: NormalizedCrop;
}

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
  profile_banner: ProfileBanner | null;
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
  media_type: MediaType;
  title: string;
  backdrop_path: string;
  rating: number | null;
  logo_path: string | null;
  logo_aspect_ratio: number | null;
  backdrop_candidates: string[];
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
