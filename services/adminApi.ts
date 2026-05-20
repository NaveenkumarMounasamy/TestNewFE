import { apiGet, apiGetBlob } from './apiClient';
import type { AuditLogItem, AdminUserDto, AnalyticsDto } from '../types/api';
import type { PaginatedList } from '../types/api';

/** GET /api/Admin/users - Admin role required */
export async function getUsers(pageNumber = 1, pageSize = 10): Promise<PaginatedList<AdminUserDto>> {
  return apiGet<PaginatedList<AdminUserDto>>('/api/Admin/users', { pageNumber, pageSize });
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
