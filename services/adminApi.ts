import { apiGet, apiGetBlob, apiPost, apiPut, apiDelete } from './apiClient';
import type { AuditLogItem, AdminUserDto, AnalyticsDto } from '../types/api';
import type { PaginatedList } from '../types/api';

/** GET /api/Admin/users - Admin role required */
export async function getUsers(pageNumber = 1, pageSize = 10): Promise<PaginatedList<AdminUserDto>> {
  return apiGet<PaginatedList<AdminUserDto>>('/api/Admin/users', { pageNumber, pageSize });
}

/** POST /api/Admin/users - Admin role required */
export async function createUser(data: { name: string; email: string; roles: string }): Promise<AdminUserDto> {
  return apiPost<AdminUserDto>('/api/Admin/users', data);
}

/** PUT /api/Admin/users/{id} - Admin role required */
export async function updateUser(id: string, data: { name: string; roles: string; isDisabled: boolean }): Promise<AdminUserDto> {
  return apiPut<AdminUserDto>(`/api/Admin/users/${id}`, data);
}

/** DELETE /api/Admin/users/{id} - Admin role required */
export async function deleteUser(id: string): Promise<void> {
  return apiDelete<void>(`/api/Admin/users/${id}`);
}

/** POST /api/Admin/users/sync - Admin role required */
export async function syncUsers(): Promise<{ message: string }> {
  return apiPost<{ message: string }>('/api/Admin/users/sync');
}

/** GET /api/Admin/analytics - Admin role required */
export async function getAnalytics(days = 30): Promise<AnalyticsDto> {
  return apiGet<AnalyticsDto>('/api/Admin/analytics', { days });
}

/** GET /api/Admin/audit-logs - Admin role required */
export async function getAuditLogs(pageNumber = 1, pageSize = 20, search?: string, days?: number, action?: string, entity?: string): Promise<PaginatedList<AuditLogItem>> {
  return apiGet<PaginatedList<AuditLogItem>>('/api/Admin/audit-logs', { pageNumber, pageSize, search, days, action, entity });
}

/** GET /api/Admin/audit-logs/export - Admin role required */
export async function exportAuditLogsCsv(search?: string, days?: number, action?: string, entity?: string): Promise<void> {
  const { blob, filename } = await apiGetBlob('/api/Admin/audit-logs/export', { search, days, action, entity });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'AuditLogs_Export.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
