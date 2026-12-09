import api from '@/src/lib/api';
import type {
  AddListItemPayload,
  CreateListPayload,
  FolderContents,
  FolderTreeData,
  ListDetail,
  ListFolder,
  ListSummary,
} from '@/src/types/lists.types';

export type {
  AddListItemPayload,
  CreateListPayload,
  FolderContents,
  FolderTreeData,
  ListDetail,
  ListFolder,
  ListItem,
  ListSummary,
  ListViewMode,
} from '@/src/types/lists.types';

interface MyListsResponse {
  data: ListSummary[];
  total: number;
  page: number;
  limit: number;
}

export async function getMyLists(
  page: number = 1,
  limit: number = 100,
): Promise<ListSummary[]> {
  const res = await api.get<MyListsResponse>('/lists/me', {
    params: { page, limit },
  });
  return res.data.data;
}

export async function getUserLists(userId: number): Promise<ListSummary[]> {
  const res = await api.get<{ data: ListSummary[] }>(`/lists/user/${userId}`);
  return res.data.data;
}

export async function getListById(listId: number): Promise<ListDetail> {
  const res = await api.get<{ data: ListDetail }>(`/lists/${listId}`);
  return res.data.data;
}

export async function addItemToList(
  listId: number,
  payload: AddListItemPayload,
): Promise<{ itemId: number }> {
  const res = await api.post<{ data: { itemId: number }; message: string }>(
    `/lists/${listId}/items`,
    payload,
  );
  return res.data.data;
}

export async function removeItemFromList(
  listId: number,
  itemId: number,
): Promise<void> {
  await api.delete(`/lists/${listId}/items/${itemId}`);
}

export async function likeList(listId: number): Promise<void> {
  await api.post(`/lists/${listId}/like`);
}

export async function unlikeList(listId: number): Promise<void> {
  await api.delete(`/lists/${listId}/like`);
}

export async function createList(
  payload: CreateListPayload,
): Promise<ListSummary> {
  const res = await api.post<{ data: ListSummary; message: string }>(
    '/lists',
    payload,
  );
  return res.data.data;
}

export async function uploadListIcon(
  listId: number,
  imageUri: string,
): Promise<string> {
  const formData = new FormData();
  formData.append('icon', {
    uri: imageUri,
    name: 'list-icon.jpg',
    type: 'image/jpeg',
  });

  const res = await api.post<{ data: { icon_url: string }; message: string }>(
    `/lists/${listId}/icon`,
    formData,
    {
      headers: { 'Content-Type': undefined },
      transformRequest: (data: FormData) => data,
    },
  );
  return res.data.data.icon_url;
}

export async function fetchFolderContents(
  folderId: number | null,
): Promise<FolderContents> {
  const res = await api.get<{
    data: { folders: ListFolder[]; lists: ListSummary[] };
    currentFolder: ListFolder | null;
  }>('/lists/folder-contents', {
    params: folderId === null ? {} : { folder_id: folderId },
  });
  return {
    folders: res.data.data.folders,
    lists: res.data.data.lists,
    currentFolder: res.data.currentFolder,
  };
}

export async function fetchFolderTree(): Promise<FolderTreeData> {
  const res = await api.get<{ data: FolderTreeData }>('/lists/folders/tree');
  return res.data.data;
}

export async function createFolder(
  name: string,
  parentFolderId: number | null,
): Promise<ListFolder> {
  const res = await api.post<{ data: ListFolder; message: string }>(
    '/lists/folders',
    { name, parent_folder_id: parentFolderId },
  );
  return res.data.data;
}

export async function moveListToFolder(
  listId: number,
  folderId: number | null,
): Promise<void> {
  await api.put(`/lists/${listId}`, { folder_id: folderId });
}

export async function pinList(listId: number): Promise<void> {
  await api.post(`/lists/${listId}/pin`);
}

export async function unpinList(listId: number): Promise<void> {
  await api.delete(`/lists/${listId}/pin`);
}

export async function pinFolder(folderId: number): Promise<void> {
  await api.post(`/lists/folders/${folderId}/pin`);
}

export async function unpinFolder(folderId: number): Promise<void> {
  await api.delete(`/lists/folders/${folderId}/pin`);
}

export async function deleteList(listId: number): Promise<void> {
  await api.delete(`/lists/${listId}`);
}
