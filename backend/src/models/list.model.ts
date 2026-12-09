export interface List {
  id: number;
  user_id: number;
  folder_id: number | null;
  pin_order: number | null;
  title: string;
  description: string | null;
  icon_url: string | null;
  view_mode: 'posters' | 'expanded';
  is_ranked: boolean;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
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

export interface ListItem {
  id: number;
  list_id: number;
  film_id: number | null;
  series_id: number | null;
  position: number;
  note: string | null;
}

export interface ListLike {
  user_id: number;
  list_id: number;
  created_at: Date;
}
