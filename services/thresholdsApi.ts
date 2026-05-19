import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from './apiClient';
import type { JsonRecord, ThresholdProfileDto } from '../types/api';

/** GET /api/thresholds */
export async function getThresholdProfiles(signal?: AbortSignal): Promise<ThresholdProfileDto[]> {
  return apiGet<ThresholdProfileDto[]>('/api/thresholds', undefined, signal);
}

/** GET /api/thresholds/domain/{domain} */
export async function getThresholdByDomain(domain: string, signal?: AbortSignal): Promise<ThresholdProfileDto> {
  return apiGet<ThresholdProfileDto>(
    `/api/thresholds/domain/${encodeURIComponent(domain)}`,
    undefined,
    signal
  );
}

/** POST /api/thresholds — create profile */
export async function createThresholdProfile(
  dto: JsonRecord,
  signal?: AbortSignal
): Promise<ThresholdProfileDto> {
  return apiPost<ThresholdProfileDto>('/api/thresholds', dto, signal);
}

/** PUT /api/thresholds/{profileId} */
export async function updateThresholdProfile(
  profileId: string,
  dto: JsonRecord,
  signal?: AbortSignal
): Promise<ThresholdProfileDto> {
  return apiPut<ThresholdProfileDto>(`/api/thresholds/${encodeURIComponent(profileId)}`, dto, signal);
}

/** PATCH /api/thresholds/{profileId}/activate */
export async function activateThresholdProfile(
  profileId: string,
  signal?: AbortSignal
): Promise<{ message?: string }> {
  return apiPatch<{ message?: string }>(`/api/thresholds/${encodeURIComponent(profileId)}/activate`, {}, signal);
}

/** DELETE /api/thresholds/{profileId} — archive */
export async function archiveThresholdProfile(profileId: string, signal?: AbortSignal): Promise<void> {
  await apiDelete<unknown>(`/api/thresholds/${encodeURIComponent(profileId)}`, signal);
}

/** POST /api/thresholds/validate — dry-run */
export async function validateThresholdProfile(dto: JsonRecord, signal?: AbortSignal): Promise<JsonRecord> {
  return apiPost<JsonRecord>('/api/thresholds/validate', dto, signal);
}

/** POST /api/thresholds/reload-cache */
export async function reloadThresholdCache(signal?: AbortSignal): Promise<{ message?: string }> {
  return apiPost<{ message?: string }>('/api/thresholds/reload-cache', {}, signal);
}
