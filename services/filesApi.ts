import { apiGet, apiPost, apiDelete, apiUpload } from './apiClient';
import type { FileItem, UploadFileResponse } from '../types/api';
import type { PaginatedList } from '../types/api';

/** GET /api/Files - returns paginated list */
export async function getFiles(pageNumber = 1, pageSize = 10): Promise<PaginatedList<FileItem>> {
  return apiGet<PaginatedList<FileItem>>('/api/Files', { pageNumber, pageSize });
}

/** POST /api/Files/upload - multipart/form-data, field name "file" */
export async function uploadFile(file: File): Promise<UploadFileResponse> {
  const formData = new FormData();
  formData.append('file', file);
  return apiUpload<UploadFileResponse>('/api/Files/upload', formData);
}

/** DELETE /api/Files/{id} */
export async function deleteFile(id: string): Promise<{ message: string }> {
  return apiDelete<{ message: string }>(`/api/Files/${encodeURIComponent(id)}`);
}
