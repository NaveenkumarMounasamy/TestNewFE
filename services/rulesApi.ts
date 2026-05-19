import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from './apiClient';
import type { JsonRecord } from '../types/api';

/** GET /api/Rules — optional domain filter */
export async function getEngineRules(domain?: string, signal?: AbortSignal): Promise<JsonRecord[]> {
  const params = domain != null && domain !== '' ? { domain } : undefined;
  return apiGet<JsonRecord[]>('/api/Rules', params, signal);
}

/** GET /api/Rules/{ruleId} */
export async function getEngineRule(ruleId: string, signal?: AbortSignal): Promise<JsonRecord> {
  return apiGet<JsonRecord>(`/api/Rules/${encodeURIComponent(ruleId)}`, undefined, signal);
}

/** GET /api/Rules/{ruleId}/history */
export async function getEngineRuleHistory(ruleId: string, signal?: AbortSignal): Promise<JsonRecord[]> {
  return apiGet<JsonRecord[]>(`/api/Rules/${encodeURIComponent(ruleId)}/history`, undefined, signal);
}

/** POST /api/Rules */
export async function createEngineRule(dto: JsonRecord, signal?: AbortSignal): Promise<{ id?: string }> {
  return apiPost<{ id?: string }>('/api/Rules', dto, signal);
}

/** PUT /api/Rules/{ruleId} */
export async function updateEngineRule(ruleId: string, dto: JsonRecord, signal?: AbortSignal): Promise<JsonRecord> {
  return apiPut<JsonRecord>(`/api/Rules/${encodeURIComponent(ruleId)}`, dto, signal);
}

/** PATCH /api/Rules/{ruleId}/toggle */
export async function toggleEngineRule(ruleId: string, signal?: AbortSignal): Promise<JsonRecord> {
  return apiPatch<JsonRecord>(`/api/Rules/${encodeURIComponent(ruleId)}/toggle`, {}, signal);
}

/** DELETE /api/Rules/{ruleId} — archive */
export async function archiveEngineRule(ruleId: string, signal?: AbortSignal): Promise<void> {
  await apiDelete<unknown>(`/api/Rules/${encodeURIComponent(ruleId)}`, signal);
}

/** POST /api/Rules/simulate — rules engine dry run */
export async function simulateRulesEngine(dto: JsonRecord, signal?: AbortSignal): Promise<JsonRecord> {
  return apiPost<JsonRecord>('/api/Rules/simulate', dto, signal);
}

/** POST /api/Rules/reload-cache */
export async function reloadRulesCache(signal?: AbortSignal): Promise<JsonRecord> {
  return apiPost<JsonRecord>('/api/Rules/reload-cache', {}, signal);
}

/** POST /api/Rules/{ruleId}/rollback */
export async function rollbackEngineRule(ruleId: string, dto: JsonRecord, signal?: AbortSignal): Promise<JsonRecord> {
  return apiPost<JsonRecord>(`/api/Rules/${encodeURIComponent(ruleId)}/rollback`, dto, signal);
}
