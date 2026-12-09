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

function parseId(value: string, label: string): number {
  const id = Number(value);
  if (isNaN(id)) throw new AppError(`Invalid ${label}`, 400);
  return id;
}

export async function getMyLists(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const limit = Math.min(Number(req.query['limit'] ?? 20) || 20, 100);
  const page = Math.max(Number(req.query['page'] ?? 1) || 1, 1);
  const result = await listsService.getMyLists(userId, page, limit);
  res.status(200).json(result);
}

export async function getListsByUserId(req: Request, res: Response): Promise<void> {
  const targetUserId = parseId(String(req.params['userId']), 'user ID');
  const rows = await listsService.getUserLists(targetUserId);
  res.status(200).json({ data: rows });
}

export async function createList(req: Request, res: Response): Promise<void> {
  const data = createListSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await listsService.createList(userId, data);
  res.status(201).json({ data: result, message: 'List created' });
}

export async function pinFolder(req: Request, res: Response): Promise<void> {
  const folderId = parseId(String(req.params['id']), 'folder ID');
  const userId = requireAuthUserId(req);
  await listsService.pinFolderService(userId, folderId);
  res.status(200).json({ message: 'Folder pinned' });
}

export async function unpinFolder(req: Request, res: Response): Promise<void> {
  const folderId = parseId(String(req.params['id']), 'folder ID');
  const userId = requireAuthUserId(req);
  await listsService.unpinFolderService(userId, folderId);
  res.status(200).json({ message: 'Folder unpinned' });
}

export async function pinList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.pinListService(userId, listId);
  res.status(200).json({ message: 'List pinned' });
}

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

export async function getFolderTree(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await listsService.getFolderTreeService(userId);
  res
    .status(200)
    .json({ data: { folders: result.folders, rootListsCount: result.rootListsCount } });
}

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

export async function getListById(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const requestingUserId = req.user?.userId;
  const result = await listsService.getListById(listId, requestingUserId);
  res.status(200).json({ data: result });
}

export async function updateList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const data = updateListSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await listsService.updateList(listId, userId, data);
  res.status(200).json({ data: result, message: 'List updated' });
}

export async function deleteList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.deleteList(listId, userId);
  res.status(200).json({ message: 'List deleted' });
}

export async function addListItem(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const data = addListItemSchema.parse(req.body);
  const userId = requireAuthUserId(req);
  const result = await listsService.addListItem(listId, userId, data);
  res.status(201).json({ data: result, message: 'Added to list' });
}

export async function removeListItem(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const itemId = parseId(String(req.params['itemId']), 'item ID');
  const userId = requireAuthUserId(req);
  await listsService.removeListItem(listId, itemId, userId);
  res.status(200).json({ message: 'Removed from list' });
}

export async function saveList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.saveList(listId, userId);
  res.status(200).json({ message: 'List saved' });
}

export async function unsaveList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.unsaveList(listId, userId);
  res.status(200).json({ message: 'List unsaved' });
}

export async function likeList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.likeList(listId, userId);
  res.status(200).json({ message: 'List liked' });
}

export async function unlikeList(req: Request, res: Response): Promise<void> {
  const listId = parseId(String(req.params['id']), 'list ID');
  const userId = requireAuthUserId(req);
  await listsService.unlikeList(listId, userId);
  res.status(200).json({ message: 'List unliked' });
}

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
