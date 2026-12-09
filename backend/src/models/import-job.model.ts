export interface ImportJob {
  id: number;
  user_id: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  total_items: number;
  imported_items: number;
  skipped_items: number;
  failed_items: number;
  error_log: string[] | null;
  current_step: string | null;
  started_at: Date | null;
  completed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}
