import type { Request, Response } from 'express';
import { requireAuthUserId } from '../middleware/auth';
import * as listsService from '../services/lists.service';
import { AppError } from '../utils/app-error';
import {
  createListSchema,
  updateListSchema,
  addListItemSchema,
  createFolderSchema,
  folderContentsQuerySchema,
} from '../validators/list.validators';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Parses a numeric ID from a route parameter string, throwing 400 if invalid.
 * @param value - The raw string from req.params.
 * @param label - Human-readable label used in the error message.
 * @returns The parsed integer ID.
 */
function parseId(value: string, label: string): number {
  const id = Number(value);
  if (isNaN(id)) throw new AppError(`Invalid ${label}`, 400);
  return id;
}

// ---------------------------------------------------------------------------
// Controllers
// ---------------------------------------------------------------------------

/** GET /api/v1/lists/me */
export async function getMyLists(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const limit = Math.min(Number(req.query['limit'] ?? 20) || 20, 100);
  const page = Math.max(Number(req.query['page'] ?? 1) || 1, 1);
  const result = await listsService.getMyLists(userId, page, limit);
  res.status(200).json(result);
}

/** GET /api/v1/lists/user/:userId */
export async function getListsByUserId(req: Request, res: Response): Promise<void> {
  const targetUserId = parseId(String(req.params['userId']), 'user ID');
  const rows = await listsService.getUserLists(targetUserId);
  res.status(200).json({ data: rows });
}

/** POST /api/v1/lists */
export async function createList(req: Request, res: Response): Promise<void> {
  const data = createListSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await listsService.createList(userId, data);
  res.status(201).json({ data: result, message: 'List created' });
}

/** POST /api/v1/lists/folders/:id/pin */
export async function pinFolder(req: Request, res: Response): Promise<void> {
  const folderId = parseId(String(req.params['id']), 'folder ID');
  const userId = requireAuthUserId(req);
  await listsService.pinFolderService(userId, folderId);
  res.status(200).json({ message: 'Folder pinned' });
}

/** DELETE /api/v1/lists/folders/:id/pin */
export async function unpinFolder(req: Request, res: Response): Promise<void> {
  const folderId = parseId(String(req.params['id']), 'folder ID');
  const userId = requireAuthUserId(req);
  await listsService.unpinFolderService(userId, folderId);
  res.status(200).json({ message: 'Folder unpinned' });
}

/** POST /api/v1/lists/:id/pin */
export async function pinList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.pinListService(userId, listId);
  res.status(200).json({ message: 'List pinned' });
}

/** DELETE /api/v1/lists/:id/pin */
export async function unpinList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.unpinListService(userId, listId);
  res.status(200).json({ message: 'List unpinned' });
}
export async function getFolderContents(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const { folder_id: folderId = null } = folderContentsQuerySchema.parse(req.query);
  const result = await listsService.getFolderContentsService(userId, folderId);
  res.status(200).json({
    data: { folders: result.folders, lists: result.lists },
    currentFolder: result.currentFolder,
  });
}

/** GET /api/v1/lists/folders/tree */
export async function getFolderTree(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await listsService.getFolderTreeService(userId);
  res
    .status(200)
    .json({ data: { folders: result.folders, rootListsCount: result.rootListsCount } });
}

/** POST /api/v1/lists/folders */
export async function createFolder(req: Request, res: Response): Promise<void> {
  const data = createFolderSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await listsService.createFolderService(
    userId,
    data.name,
    data.parent_folder_id ?? null,
  );
  res.status(201).json({ data: result, message: 'Folder created' });
}

/** GET /api/v1/lists/:id */
export async function getListById(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const requestingUserId = req.user?.userId;
  const result = await listsService.getListById(listId, requestingUserId);
  res.status(200).json({ data: result });
}

/** PUT /api/v1/lists/:id */
export async function updateList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const data = updateListSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await listsService.updateList(listId, userId, data);
  res.status(200).json({ data: result, message: 'List updated' });
}

/** DELETE /api/v1/lists/:id */
export async function deleteList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.deleteList(listId, userId);
  res.status(200).json({ message: 'List deleted' });
}

/** POST /api/v1/lists/:id/items */
export async function addListItem(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const data = addListItemSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await listsService.addListItem(listId, userId, data);
  res.status(201).json({ data: result, message: 'Added to list' });
}

/** DELETE /api/v1/lists/:id/items/:itemId */
export async function removeListItem(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const itemId = parseId(String(req.params['itemId']), 'item ID');
  const userId = requireAuthUserId(req);
  await listsService.removeListItem(listId, itemId, userId);
  res.status(200).json({ message: 'Removed from list' });
}

/** POST /api/v1/lists/:id/save */
export async function saveList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.saveList(listId, userId);
  res.status(200).json({ message: 'List saved' });
}

/** DELETE /api/v1/lists/:id/save */
export async function unsaveList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.unsaveList(listId, userId);
  res.status(200).json({ message: 'List unsaved' });
}

/** POST /api/v1/lists/:id/like */
export async function likeList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.likeList(listId, userId);
  res.status(200).json({ message: 'List liked' });
}

/** DELETE /api/v1/lists/:id/like */
export async function unlikeList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.unlikeList(listId, userId);
  res.status(200).json({ message: 'List unliked' });
}

/** POST /api/v1/lists/:id/icon (multipart/form-data, field: `icon`) */
export async function uploadListIcon(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);

  if (!req.file) {
    throw new AppError('No image file provided', 400);
  }

  const result = await listsService.uploadListIconService(
    listId,
    userId,
    req.file.buffer,
    req.file.mimetype,
  );

  res.status(200).json({
    data: result,
    message: 'List icon updated',
  });
}
