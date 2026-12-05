import { Router } from 'express';
import {
  getMyLists,
  getListsByUserId,
  createList,
  getListById,
  updateList,
  deleteList,
  addListItem,
  removeListItem,
  saveList,
  unsaveList,
  likeList,
  unlikeList,
  uploadListIcon,
  getFolderContents,
  getFolderTree,
  createFolder,
  pinFolder,
  unpinFolder,
  pinList,
  unpinList,
} from '../controllers/lists.controller';
import { optionalAccessToken, verifyAccessToken } from '../middleware/auth';
import { upload } from '../middleware/upload';

const router = Router();

// /me and /user/:userId must be before /:id to avoid param collision.
router.get('/me', verifyAccessToken, getMyLists);
router.get('/user/:userId', getListsByUserId);

// Folder routes must be before /:id to avoid param collision.
router.get('/folder-contents', verifyAccessToken, getFolderContents);
router.get('/folders/tree', verifyAccessToken, getFolderTree);
router.post('/folders', verifyAccessToken, createFolder);
router.post('/folders/:id/pin', verifyAccessToken, pinFolder);
router.delete('/folders/:id/pin', verifyAccessToken, unpinFolder);

router.post('/', verifyAccessToken, createList);
router.get('/:id', optionalAccessToken, getListById);
router.put('/:id', verifyAccessToken, updateList);
router.delete('/:id', verifyAccessToken, deleteList);
router.post('/:id/items', verifyAccessToken, addListItem);
router.delete('/:id/items/:itemId', verifyAccessToken, removeListItem);
router.post('/:id/save', verifyAccessToken, saveList);
router.delete('/:id/save', verifyAccessToken, unsaveList);
router.post('/:id/like', verifyAccessToken, likeList);
router.delete('/:id/like', verifyAccessToken, unlikeList);
router.post('/:id/pin', verifyAccessToken, pinList);
router.delete('/:id/pin', verifyAccessToken, unpinList);
router.post('/:id/icon', verifyAccessToken, upload.single('icon'), uploadListIcon);

export default router;
