import { query, execute, sqlInteger, assignIfSent } from '../config/db';
import cloudinary from '../config/cloudinary';
import { AppError } from '../utils/app-error';
import type {
  CreateListInput,
  UpdateListInput,
  AddListItemInput,
} from '../validators/list.validators';
import type { ListFolder } from '../models/list.model';

export interface ListSummaryRow {
  id: number;
  title: string;
  description: string | null;
  icon_url: string | null;
  view_mode: 'posters' | 'expanded';
  is_public: number;
  is_ranked: number;
  items_count: number;
  created_at: Date;
  updated_at: Date;
  owner_username: string;
  owner_avatar: string | null;
  is_saved: number;
  cover_backdrop_path: string | null;
}

export interface ListDetailRow {
  id: number;
  title: string;
  description: string | null;
  icon_url: string | null;
  view_mode: 'posters' | 'expanded';
  is_public: number;
  is_ranked: number;
  items_count: number;
  created_at: Date;
  updated_at: Date;
  owner_id: number;
  owner_username: string;
  owner_name: string | null;
  owner_avatar: string | null;
  likes_count: number;
  is_liked: number;
  comments_count: number;
}

export interface ListItemRow {
  id: number;
  position: number;
  note: string | null;
  added_at: Date;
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

interface ListOwnerRow {
  id: number;
  user_id: number;
  is_public: number;
  is_ranked: number;
}

interface IdRow {
  id: number;
}

interface DuplicateRow {
  id: number;
}

interface MaxPositionRow {
  max_pos: number;
}

async function fetchListOrThrow(listId: number): Promise<ListOwnerRow> {
  const [list] = await query<ListOwnerRow>(
    `SELECT id, user_id, is_public, is_ranked FROM lists WHERE id = ?`,
    [listId],
  );
  if (!list) throw new AppError('List not found', 404);
  return list;
}

const MAX_FOLDER_DEPTH = 3;

async function fetchFolderForUser(
  folderId: number,
  userId: number,
): Promise<ListFolder> {
  const [folder] = await query<ListFolder>(
    `SELECT
       f.id,
       f.name,
       f.parent_folder_id,
       f.depth,
       f.pin_order,
       (SELECT COUNT(*) FROM lists l WHERE l.folder_id = f.id) AS lists_count,
       (SELECT COUNT(*) FROM list_folders sf WHERE sf.parent_folder_id = f.id) AS subfolders_count,
       CAST(f.created_at AS CHAR) AS created_at,
       CAST(f.updated_at AS CHAR) AS updated_at
     FROM list_folders f
     WHERE f.id = ? AND f.user_id = ?`,
    [folderId, userId],
  );
  if (!folder) throw new AppError('Folder not found', 404);
  return folder;
}

export async function getMyLists(
  userId: number,
  page: number,
  limit: number,
): Promise<{ data: ListSummaryRow[]; total: number; page: number; limit: number }> {
  const clampedLimit = Math.min(limit, 100);
  const offset = (page - 1) * clampedLimit;

  const [countRow] = await query<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM lists l
     WHERE l.user_id = ? OR l.id IN (
       SELECT list_id FROM saved_lists WHERE user_id = ?
     )`,
    [userId, userId],
  );
  const total = countRow.total;

  const rows = await query<ListSummaryRow>(
    `SELECT
       l.id,
       l.title,
       l.description,
       l.icon_url,
       l.view_mode,
       l.is_public,
       l.is_ranked,
       l.items_count,
       l.created_at,
       l.updated_at,
       u.username   AS owner_username,
       u.avatar_url AS owner_avatar,
       CASE WHEN l.user_id = ? THEN false ELSE true END AS is_saved,
       (SELECT COALESCE(f2.backdrop_path, s2.backdrop_path)
        FROM list_items li2
        LEFT JOIN films  f2 ON li2.film_id   = f2.id
        LEFT JOIN series s2 ON li2.series_id = s2.id
        WHERE li2.list_id = l.id
        ORDER BY li2.position ASC, li2.added_at ASC
        LIMIT 1) AS cover_backdrop_path
     FROM lists l
     JOIN users u ON l.user_id = u.id
     WHERE l.user_id = ? OR l.id IN (
       SELECT list_id FROM saved_lists WHERE user_id = ?
     )
     ORDER BY l.updated_at DESC
     LIMIT ? OFFSET ?`,
    [userId, userId, userId, sqlInteger(clampedLimit), sqlInteger(offset)],
  );

  return { data: rows, total, page, limit: clampedLimit };
}

export async function getUserLists(
  targetUserId: number,
): Promise<ListSummaryRow[]> {
  const rows = await query<ListSummaryRow>(
    `SELECT
       l.id,
       l.title,
       l.description,
       l.icon_url,
       l.view_mode,
       l.is_public,
       l.is_ranked,
       l.items_count,
       l.created_at,
       l.updated_at,
       u.username   AS owner_username,
       u.avatar_url AS owner_avatar,
       0            AS is_saved,
       (SELECT COALESCE(f2.backdrop_path, s2.backdrop_path)
        FROM list_items li2
        LEFT JOIN films  f2 ON li2.film_id   = f2.id
        LEFT JOIN series s2 ON li2.series_id = s2.id
        WHERE li2.list_id = l.id
        ORDER BY li2.position ASC, li2.added_at ASC
        LIMIT 1) AS cover_backdrop_path
     FROM lists l
     JOIN users u ON l.user_id = u.id
     WHERE l.user_id = ? AND l.is_public = 1
     ORDER BY l.updated_at DESC`,
    [targetUserId],
  );
  return rows;
}

export async function createList(
  userId: number,
  data: CreateListInput,
): Promise<ListSummaryRow> {
  const result = await execute(
    `INSERT INTO lists (user_id, title, description, icon_url, view_mode, is_public, is_ranked, items_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      userId,
      data.title,
      data.description ?? null,
      data.icon_url ?? null,
      data.view_mode,
      data.is_public ? 1 : 0,
      data.is_ranked ? 1 : 0,
    ],
  );

  const [summary] = await query<ListSummaryRow>(
    `SELECT
       l.id,
       l.title,
       l.description,
       l.icon_url,
       l.view_mode,
       l.is_public,
       l.is_ranked,
       l.items_count,
       l.created_at,
       l.updated_at,
       u.username   AS owner_username,
       u.avatar_url AS owner_avatar,
       CASE WHEN l.user_id = ? THEN false ELSE true END AS is_saved,
       NULL AS cover_backdrop_path
     FROM lists l
     JOIN users u ON l.user_id = u.id
     WHERE l.id = ?`,
    [userId, result.insertId],
  );
  return summary;
}

export async function getFolderContentsService(
  userId: number,
  folderId: number | null,
): Promise<{
  folders: ListFolder[];
  lists: ListSummaryRow[];
  currentFolder: ListFolder | null;
}> {
  const currentFolder =
    folderId === null ? null : await fetchFolderForUser(folderId, userId);

  const folders = await query<ListFolder>(
    `SELECT
       f.id,
       f.name,
       f.parent_folder_id,
       f.depth,
       f.pin_order,
       (SELECT COUNT(*) FROM lists l WHERE l.folder_id = f.id) AS lists_count,
       (SELECT COUNT(*) FROM list_folders sf WHERE sf.parent_folder_id = f.id) AS subfolders_count,
       CAST(f.created_at AS CHAR) AS created_at,
       CAST(f.updated_at AS CHAR) AS updated_at
     FROM list_folders f
     WHERE f.user_id = ? AND f.parent_folder_id <=> ?
     ORDER BY (f.pin_order IS NULL) ASC, f.pin_order ASC, f.created_at ASC`,
    [userId, folderId],
  );

  const lists = await query<ListSummaryRow>(
    `SELECT
       l.id,
       l.title,
       l.description,
       l.icon_url,
       l.view_mode,
       l.is_public,
       l.is_ranked,
       l.items_count,
       l.created_at,
       l.updated_at,
       l.pin_order,
       u.username   AS owner_username,
       u.avatar_url AS owner_avatar,
       false AS is_saved,
       (SELECT COALESCE(f2.backdrop_path, s2.backdrop_path)
        FROM list_items li2
        LEFT JOIN films  f2 ON li2.film_id   = f2.id
        LEFT JOIN series s2 ON li2.series_id = s2.id
        WHERE li2.list_id = l.id
        ORDER BY li2.position ASC, li2.added_at ASC
        LIMIT 1) AS cover_backdrop_path
     FROM lists l
     JOIN users u ON l.user_id = u.id
     WHERE l.user_id = ? AND l.folder_id <=> ?
     ORDER BY (l.pin_order IS NULL) ASC, l.pin_order ASC, l.created_at ASC`,
    [userId, folderId],
  );

  return { folders, lists, currentFolder };
}

export async function pinFolderService(
  userId: number,
  folderId: number,
): Promise<void> {
  await fetchFolderForUser(folderId, userId);
  await execute(
    `UPDATE list_folders SET pin_order = UNIX_TIMESTAMP() WHERE id = ?`,
    [folderId],
  );
}

export async function unpinFolderService(
  userId: number,
  folderId: number,
): Promise<void> {
  await fetchFolderForUser(folderId, userId);
  await execute(
    `UPDATE list_folders SET pin_order = NULL WHERE id = ?`,
    [folderId],
  );
}
export async function pinListService(
  userId: number,
  listId: number,
): Promise<void> {
  const list = await fetchListOrThrow(listId);
  if (list.user_id !== userId) throw new AppError('Forbidden', 403);
  await execute(
    `UPDATE lists SET pin_order = UNIX_TIMESTAMP() WHERE id = ?`,
    [listId],
  );
}

export async function unpinListService(
  userId: number,
  listId: number,
): Promise<void> {
  const list = await fetchListOrThrow(listId);
  if (list.user_id !== userId) throw new AppError('Forbidden', 403);
  await execute(
    `UPDATE lists SET pin_order = NULL WHERE id = ?`,
    [listId],
  );
}

export async function getFolderTreeService(
  userId: number,
): Promise<{ folders: ListFolder[]; rootListsCount: number }> {
  const folders = await query<ListFolder>(
    `SELECT
       f.id,
       f.name,
       f.parent_folder_id,
       f.depth,
       f.pin_order,
       (SELECT COUNT(*) FROM lists l WHERE l.folder_id = f.id) AS lists_count,
       (SELECT COUNT(*) FROM list_folders sf WHERE sf.parent_folder_id = f.id) AS subfolders_count,
       CAST(f.created_at AS CHAR) AS created_at,
       CAST(f.updated_at AS CHAR) AS updated_at
     FROM list_folders f
     WHERE f.user_id = ?
     ORDER BY f.created_at ASC`,
    [userId],
  );

  const [countRow] = await query<{ total: number }>(
    `SELECT COUNT(*) AS total FROM lists WHERE user_id = ? AND folder_id IS NULL`,
    [userId],
  );
  const rootListsCount = countRow.total;

  return { folders, rootListsCount };
}

export async function createFolderService(
  userId: number,
  name: string,
  parentFolderId: number | null,
): Promise<ListFolder> {
  let depth = 1;
  if (parentFolderId !== null) {
    const parent = await fetchFolderForUser(parentFolderId, userId);
    depth = parent.depth + 1;
    if (depth > MAX_FOLDER_DEPTH) {
      throw new AppError(
        `Maximum folder nesting depth (${MAX_FOLDER_DEPTH}) exceeded`,
        400,
      );
    }
  }

  const result = await execute(
    `INSERT INTO list_folders (user_id, parent_folder_id, name, depth)
     VALUES (?, ?, ?, ?)`,
    [userId, parentFolderId, name, depth],
  );

  return fetchFolderForUser(result.insertId, userId);
}

export async function getListById(
  listId: number,
  requestingUserId: number | undefined,
): Promise<ListDetailRow & { items: ListItemRow[] }> {
  const [list] = await query<ListDetailRow>(
    `SELECT
       l.id,
       l.title,
       l.description,
       l.icon_url,
       l.view_mode,
       l.is_public,
       l.is_ranked,
       l.items_count,
       l.created_at,
       l.updated_at,
       u.id         AS owner_id,
       u.username   AS owner_username,
       u.name       AS owner_name,
       u.avatar_url AS owner_avatar,
       (SELECT COUNT(*) FROM list_likes ll WHERE ll.list_id = l.id) AS likes_count,
       EXISTS(
         SELECT 1 FROM list_likes ll
         WHERE ll.list_id = l.id AND ll.user_id = ?
       ) AS is_liked,
       0 AS comments_count
     FROM lists l
     JOIN users u ON l.user_id = u.id
     WHERE l.id = ?`,
    [requestingUserId ?? 0, listId],
  );
  if (!list) throw new AppError('List not found', 404);

  if (!list.is_public) {
    if (requestingUserId === undefined || requestingUserId !== list.owner_id) {
      throw new AppError('List not found', 404);
    }
  }

  const items = await query<ListItemRow>(
    `SELECT
       li.id,
       li.position,
       li.note,
       li.added_at,
       f.tmdb_id        AS film_tmdb_id,
       f.title          AS film_title,
       f.poster_path    AS film_poster,
       f.backdrop_path  AS film_backdrop,
       f.overview       AS film_overview,
       f.release_date   AS film_release_date,
       YEAR(f.release_date) AS film_release_year,
       (SELECT fc.person_name FROM film_credits fc
         WHERE fc.film_id = f.id AND fc.role = 'director'
         ORDER BY fc.id ASC LIMIT 1) AS film_director,
       f.runtime_min    AS film_runtime_min,
       s.tmdb_id        AS series_tmdb_id,
       s.title          AS series_title,
       s.poster_path    AS series_poster,
       s.backdrop_path  AS series_backdrop,
       s.overview       AS series_overview,
       s.first_air_date AS series_first_air_date,
       YEAR(s.first_air_date) AS series_first_air_year,
       (SELECT sc.person_name FROM series_credits sc
         WHERE sc.series_id = s.id AND sc.role = 'director'
         ORDER BY sc.id ASC LIMIT 1) AS series_creator,
       s.seasons_count  AS series_number_of_seasons
     FROM list_items li
     LEFT JOIN films  f ON li.film_id   = f.id
     LEFT JOIN series s ON li.series_id = s.id
     WHERE li.list_id = ?
     ORDER BY li.position ASC, li.added_at ASC`,
    [listId],
  );

  return { ...list, items };
}

export async function updateList(
  listId: number,
  userId: number,
  data: UpdateListInput,
): Promise<{ listId: number }> {
  const list = await fetchListOrThrow(listId);
  if (list.user_id !== userId) throw new AppError('Forbidden', 403);

  if (data.folder_id != null) {
    await fetchFolderForUser(data.folder_id, userId);
  }

  const changes = [
    data.title,
    data.description,
    data.icon_url,
    data.view_mode,
    data.is_public,
    data.is_ranked,
    data.folder_id,
  ];
  if (changes.some((value) => value !== undefined)) {
    await execute(
      `UPDATE lists
          SET title       = IF(?, ?, title),
              description = IF(?, ?, description),
              icon_url    = IF(?, ?, icon_url),
              view_mode   = IF(?, ?, view_mode),
              is_public   = IF(?, ?, is_public),
              is_ranked   = IF(?, ?, is_ranked),
              folder_id   = IF(?, ?, folder_id)
        WHERE id = ?`,
      [
        ...assignIfSent(data.title),
        ...assignIfSent(data.description),
        ...assignIfSent(data.icon_url),
        ...assignIfSent(data.view_mode),
        ...assignIfSent(data.is_public),
        ...assignIfSent(data.is_ranked),
        ...assignIfSent(data.folder_id),
        listId,
      ],
    );
  }

  return { listId };
}

export async function deleteList(listId: number, userId: number): Promise<void> {
  const list = await fetchListOrThrow(listId);
  if (list.user_id !== userId) throw new AppError('Forbidden', 403);
  await execute(`DELETE FROM lists WHERE id = ?`, [listId]);
}

export async function addListItem(
  listId: number,
  userId: number,
  data: AddListItemInput,
): Promise<{ itemId: number }> {
  const list = await fetchListOrThrow(listId);
  if (list.user_id !== userId) throw new AppError('Forbidden', 403);

  const hasBoth = data.film_id !== undefined && data.series_id !== undefined;
  const hasNeither = data.film_id === undefined && data.series_id === undefined;
  if (hasBoth || hasNeither) {
    throw new AppError('Provide either film_id or series_id, not both', 400);
  }

  let internalFilmId: number | null = null;
  let internalSeriesId: number | null = null;

  if (data.film_id !== undefined) {
    const [film] = await query<IdRow>(`SELECT id FROM films WHERE tmdb_id = ?`, [data.film_id]);
    if (!film) {
      throw new AppError('Film not found — visit /films/:tmdbId first to cache it', 404);
    }
    internalFilmId = film.id;
  }

  if (data.series_id !== undefined) {
    const [series] = await query<IdRow>(`SELECT id FROM series WHERE tmdb_id = ?`, [data.series_id]);
    if (!series) {
      throw new AppError('Series not found — visit /series/:tmdbId first to cache it', 404);
    }
    internalSeriesId = series.id;
  }

  const [duplicate] = await query<DuplicateRow>(
    `SELECT id FROM list_items
     WHERE list_id = ?
       AND (film_id = ? OR series_id = ?)`,
    [listId, internalFilmId ?? null, internalSeriesId ?? null],
  );
  if (duplicate) throw new AppError('Title already in this list', 409);

  let position = data.position;
  if (position === undefined) {
    const [maxRow] = await query<MaxPositionRow>(
      `SELECT COALESCE(MAX(position), 0) AS max_pos FROM list_items WHERE list_id = ?`,
      [listId],
    );
    position = maxRow.max_pos + 1;
  } else if (list.is_ranked) {
    const [posConflict] = await query<IdRow>(
      `SELECT id FROM list_items WHERE list_id = ? AND position = ?`,
      [listId, position],
    );
    if (posConflict) throw new AppError('A title already occupies that position', 409);
  }

  let result;
  try {
    result = await execute(
      `INSERT INTO list_items (list_id, film_id, series_id, position, note)
       VALUES (?, ?, ?, ?, ?)`,
      [listId, internalFilmId, internalSeriesId, position, data.note ?? null],
    );
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'errno' in err &&
      (err as { errno: number }).errno === 1062
    ) {
      throw new AppError('Title already in this list', 409);
    }
    throw err;
  }

  await execute(
    `UPDATE lists SET items_count = (SELECT COUNT(*) FROM list_items WHERE list_id = ?) WHERE id = ?`,
    [listId, listId],
  );

  return { itemId: result.insertId };
}

export async function removeListItem(
  listId: number,
  itemId: number,
  userId: number,
): Promise<void> {
  const list = await fetchListOrThrow(listId);
  if (list.user_id !== userId) throw new AppError('Forbidden', 403);

  const [item] = await query<IdRow>(
    `SELECT id FROM list_items WHERE id = ? AND list_id = ?`,
    [itemId, listId],
  );
  if (!item) throw new AppError('Item not found in this list', 404);

  await execute(`DELETE FROM list_items WHERE id = ?`, [itemId]);
  await execute(
    `UPDATE lists SET items_count = (SELECT COUNT(*) FROM list_items WHERE list_id = ?) WHERE id = ?`,
    [listId, listId],
  );
}

export async function saveList(listId: number, userId: number): Promise<void> {
  const list = await fetchListOrThrow(listId);

  if (list.user_id === userId) {
    throw new AppError('Cannot save your own list', 400);
  }
  if (!list.is_public) {
    throw new AppError('List not found', 404);
  }

  await execute(
    `INSERT IGNORE INTO saved_lists (user_id, list_id) VALUES (?, ?)`,
    [userId, listId],
  );
}

export async function unsaveList(listId: number, userId: number): Promise<void> {
  await fetchListOrThrow(listId);
  await execute(
    `DELETE FROM saved_lists WHERE user_id = ? AND list_id = ?`,
    [userId, listId],
  );
}

export async function likeList(listId: number, userId: number): Promise<void> {
  await fetchListOrThrow(listId);

  try {
    await execute(
      `INSERT INTO list_likes (user_id, list_id) VALUES (?, ?)`,
      [userId, listId],
    );
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'errno' in err &&
      (err as { errno: number }).errno === 1062
    ) {
      throw new AppError('Already liked', 409);
    }
    throw err;
  }
}

export async function unlikeList(listId: number, userId: number): Promise<void> {
  await fetchListOrThrow(listId);
  await execute(
    `DELETE FROM list_likes WHERE user_id = ? AND list_id = ?`,
    [userId, listId],
  );
}

export async function uploadListIconService(
  listId: number,
  userId: number,
  buffer: Buffer,
  mimetype: string,
): Promise<{ icon_url: string }> {
  const list = await fetchListOrThrow(listId);
  if (list.user_id !== userId) throw new AppError('Forbidden', 403);

  const dataUri = `data:${mimetype};base64,${buffer.toString('base64')}`;

  const result = await cloudinary.uploader.upload(dataUri, {
    folder: 'overture/list-icons',
    public_id: `list_${listId}`,
    resource_type: 'image',
    overwrite: true,
    transformation: [{ quality: 'auto', fetch_format: 'auto' }],
  });

  await execute('UPDATE lists SET icon_url = ? WHERE id = ?', [
    result.secure_url,
    listId,
  ]);

  return { icon_url: result.secure_url };
}
