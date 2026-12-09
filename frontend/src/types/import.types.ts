export type ImportStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type ImportStep =
  | 'preparing'
  | 'profile'
  | 'diary'
  | 'ratings'
  | 'watchlist'
  | 'likes'
  | 'reviews'
  | 'interrupted';

export interface ImportJob {
  id: number;
  status: ImportStatus;
  total_items: number;
  imported_items: number;
  skipped_items: number;
  failed_items: number;
  error_log: string[] | null;
  current_step?: ImportStep | null;
  created_at: string;
  updated_at: string;
}
