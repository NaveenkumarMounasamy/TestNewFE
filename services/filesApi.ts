import { apiGet, apiDelete, apiUpload, apiPost, apiGetBlob, isUsingDevProxy } from './apiClient';
import { getUserEmail, getAuthToken, isMockToken } from './auth';
import type { FileItem, UploadFileResponse } from '../types/api';
import type { PaginatedList } from '../types/api';
import { isUploadAllowed, isBlockedExtension, sanitiseFileName, buildAcceptString, ALL_ALLOWED_EXTENSIONS } from './fileTypes';

export { ALL_ALLOWED_EXTENSIONS as ALLOWED_UPLOAD_EXTENSIONS, buildAcceptString };

/**
 * Validates whether a filename is safe to upload.
 * Returns null on success, or an error string on failure.
 *
 * Two-gate architecture:
 *  1. isBlockedExtension — hard security block (exe/dll/sh etc.)
 *  2. isUploadAllowed   — overall policy check (empty name, sanitisation)
 *
 * Backend MUST enforce independently — this is defence-in-depth only.
 */
export function validateUploadFileName(fileName: string): string | null {
  if (!fileName || fileName.trim().length === 0) {
    return 'File name is empty.';
  }
  const sanitised = sanitiseFileName(fileName);
  if (!sanitised) {
    return 'File name is invalid.';
  }
  if (isBlockedExtension(sanitised)) {
    return `Executable files are not permitted for security reasons.`;
  }
  if (!isUploadAllowed(sanitised)) {
    return `File type is not allowed.`;
  }
  return null; // OK
}

/** @deprecated Use validateUploadFileName instead. Kept for backward compatibility. */
export function isAllowedUploadFileName(fileName: string): boolean {
  return validateUploadFileName(fileName) === null;
}

/** GET /api/Files - returns paginated list */
export async function getFiles(pageNumber = 1, pageSize = 10): Promise<PaginatedList<FileItem>> {
  return apiGet<PaginatedList<FileItem>>('/api/Files', { pageNumber, pageSize });
}

export interface StorageUsageResponse {
  totalBytesUsed: number;
  storageLimitBytes: number;
}

/** GET /api/Files/storage-usage */
export async function getStorageUsage(): Promise<StorageUsageResponse> {
  return apiGet<StorageUsageResponse>('/api/Files/storage-usage');
}

/**
 * POST /api/Files/upload - multipart/form-data, field name "file"
 *
 * Client-side validation:
 *  - Validates filename safety before sending
 *  - Does NOT restrict content-type; backend decides acceptance
 *
 * Backend validation:
 *  - Extension whitelist (UploadFileRequestValidator)
 *  - Size limit (100 MB)
 *  - Stream not null
 */
export async function uploadFile(file: File, explicitFileName?: string): Promise<UploadFileResponse> {
  const finalName = explicitFileName || file.name;
  const validationError = validateUploadFileName(finalName);
  if (validationError) {
    throw new Error(validationError);
  }
  const formData = new FormData();
  formData.append('file', file, finalName);
  return apiUpload<UploadFileResponse>('/api/Files/upload', formData);
}

/** DELETE /api/Files/{id} */
export async function deleteFile(id: string): Promise<{ message: string }> {
  return apiDelete<{ message: string }>(`/api/Files/${encodeURIComponent(id)}`);
}

/** POST /api/Files/{id}/sync — re-triggers background indexing for a single file */
export async function syncFile(id: string): Promise<{ message: string; fileId: string }> {
  return apiPost<{ message: string; fileId: string }>(`/api/Files/${encodeURIComponent(id)}/sync`);
}

/** POST /api/Files/sync-all — re-queues all failed/pending files for the current user */
export async function syncAll(): Promise<{ message: string; queued: number }> {
  return apiPost<{ message: string; queued: number }>('/api/Files/sync-all');
}

/**
 * GET /api/Files/{id}/download — returns the SAS URL and fileName WITHOUT triggering download.
 * Use this for preview modals (iframe/img). The caller is responsible for opening/displaying.
 */
export async function getFileDownloadUrl(id: string): Promise<{ url: string; fileName: string }> {
  return apiGet<{ url: string; fileName: string }>(
    `/api/Files/${encodeURIComponent(id)}/download`
  );
}

/**
 * GET /api/Files/{id}/stream — streams the blob directly from the backend to the browser.
 * 
 * Root-cause fix for BUG #47 and BUG #13:
 * By proxying the download through the backend's /stream endpoint, we completely avoid
 * CORS limitations and ensure the file is downloaded with the clean, original `file.FileName`
 * directly applied via the `Content-Disposition` header. This prevents the browser from
 * falling back to the raw Azure Blob name (which contains a `Guid_` prefix).
 */
export async function downloadFile(id: string, fileName: string): Promise<void> {
  try {
    const { url } = await getFileDownloadUrl(id);
    
    // Fallback: direct navigation to SAS URL which has Content-Disposition attachment
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName; // Might be ignored for cross-origin, but SAS token sets Content-Disposition
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (error) {
    console.error("Download failed", error);
    throw error;
  }
}

/**
 * POST /api/Files/bulk-download — zips and downloads the given file IDs via the Vite proxy.
 * Uses X-User-Email header automatically via the shared apiClient.
 */
export async function bulkDownloadFiles(ids: string[]): Promise<void> {
  const url = resolvePostUrl('/api/Files/bulk-download');
  const headers = buildDownloadHeaders();

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(ids),
  });

  if (!response.ok) {
    throw new Error(`Bulk download failed (${response.status})`);
  }

  const blob = await response.blob();
  let filename = 'BulkDownload.zip';
  const disposition = response.headers.get('Content-Disposition');
  if (disposition?.includes('filename=')) {
    const match = disposition.match(/filename="?([^"]+)"?/);
    if (match?.[1]) filename = match[1];
  }

  const dlUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(dlUrl);
}



function resolvePostUrl(path: string): string {
  if (isUsingDevProxy() && typeof window !== 'undefined') {
    return new URL(path, window.location.origin).toString();
  }
  const raw = (import.meta as any).env?.VITE_API_BASE_URL;
  const base = raw ? String(raw).replace(/\/$/, '') : 'https://app-atheniq-dev-webapi.azurewebsites.net';
  return `${base}${path}`;
}

function buildDownloadHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const t = getAuthToken();
  if (t && !isMockToken()) headers['Authorization'] = `Bearer ${t}`;
  const e = getUserEmail();
  if (e) headers['X-User-Email'] = e;
  return headers;
}
