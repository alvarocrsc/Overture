import { executeMany } from '../config/db';
import type { Transaction } from '../config/db';
import { inLockOrder } from '../utils/lock-order';

export interface TmdbGenre {
  id: number;
  name: string;
}

export async function upsertGenres(genres: readonly TmdbGenre[], tx: Transaction): Promise<void> {
  if (genres.length === 0) return;
  const rows = inLockOrder(genres).map((genre) => [genre.name, genre.id]);
  await executeMany(
    `INSERT INTO genres (name, tmdb_genre_id) VALUES ?
     ON DUPLICATE KEY UPDATE name = VALUES(name)`,
    [rows],
    tx,
  );
}
