export type ListViewMode = 'posters' | 'expanded';

export type MediaType = 'film' | 'series';

export interface ListSummary {
  id: number;
  title: string;
  description: string | null;
  icon_url: string | null;
  view_mode: ListViewMode;
  is_public: 0 | 1;
  is_ranked: 0 | 1;
  items_count: number;
  created_at: string;
  updated_at: string;
  owner_username: string;
  owner_avatar: string | null;
  is_saved: 0 | 1;
  cover_backdrop_path: string | null;
  folder_id: number | null;
  pin_order: number | null;
}

export interface ListItem {
  id: number;
  position: number;
  note: string | null;
  added_at: string;
  film_tmdb_id: number | null;
  film_title: string | null;
  film_poster: string | null;
  film_backdrop: string | null;
  film_overview: string | null;
  film_release_date: string | null;
  film_release_year: number | null;
  film_director: string | null;
  film_runtime_min: number | null;
  series_tmdb_id: number | null;
  series_title: string | null;
  series_poster: string | null;
  series_backdrop: string | null;
  series_overview: string | null;
  series_first_air_date: string | null;
  series_first_air_year: number | null;
  series_creator: string | null;
  series_number_of_seasons: number | null;
}

export interface NormalizedListItem {
  itemId: number;
  position: number;
  mediaType: MediaType;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string | null;
  year: string | null;
  directorOrCreator: string | null;
  runtimeOrSeasons: number | null;
}

export interface ListDetail {
  id: number;
  title: string;
  description: string | null;
  icon_url: string | null;
  view_mode: ListViewMode;
  is_public: 0 | 1;
  is_ranked: 0 | 1;
  items_count: number;
  created_at: string;
  updated_at: string;
  owner_id: number;
  owner_username: string;
  owner_name: string | null;
  owner_avatar: string | null;
  likes_count: number;
  is_liked: 0 | 1;
  comments_count: number;
  items: ListItem[];
}

export interface AddListItemPayload {
  film_id?: number;
  series_id?: number;
  position?: number;
  note?: string | null;
}

export interface CreateListPayload {
  title: string;
  description?: string;
  is_public?: boolean;
  is_ranked?: boolean;
  view_mode?: ListViewMode;
}

export interface ListFolder {
  id: number;
  name: string;
  parent_folder_id: number | null;
  depth: number;
  pin_order: number | null;
  lists_count: number;
  subfolders_count: number;
  created_at: string;
  updated_at: string;
}

export interface FolderContents {
  folders: ListFolder[];
  lists: ListSummary[];
  currentFolder: ListFolder | null;
}

export interface FolderTreeData {
  folders: ListFolder[];
  rootListsCount: number;
}
