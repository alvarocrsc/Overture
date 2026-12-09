export interface User {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  name: string | null;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  birth_date: string | null;
  role: 'user' | 'admin';
  accent_color: string;
  profile_backdrop_tmdb_id: number | null;
  profile_backdrop_media_type: 'film' | 'series' | null;
  profile_backdrop_file_path: string | null;
  profile_backdrop_source_width: number | null;
  profile_backdrop_source_height: number | null;
  profile_backdrop_crop_x: string | null;
  profile_backdrop_crop_y: string | null;
  profile_backdrop_crop_w: string | null;
  profile_backdrop_crop_h: string | null;
  home_backdrop_tmdb_id: number | null;
  created_at: Date;
  updated_at: Date;
}
