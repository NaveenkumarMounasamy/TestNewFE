import { apiPost } from './apiClient';
import type { RetrievalSearchBody, QueryPreprocessBody, JsonRecord } from '../types/api';

/** POST /api/retrieval/search — hybrid retrieval (JWT) */
export async function retrievalSearch(
  body: RetrievalSearchBody,
  signal?: AbortSignal
): Promise<JsonRecord[]> {
  return apiPost<JsonRecord[]>('/api/retrieval/search', body, signal);
}

/** POST /api/query/preprocess — query normalization (JWT) */
export async function queryPreprocess(
  body: QueryPreprocessBody,
  signal?: AbortSignal
): Promise<JsonRecord> {
  return apiPost<JsonRecord>('/api/query/preprocess', body, signal);
}
