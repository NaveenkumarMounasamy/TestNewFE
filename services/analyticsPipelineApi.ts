import { apiGet } from './apiClient';
import type { AnalyticsWindowParams, JsonRecord } from '../types/api';

function windowParams(params?: AnalyticsWindowParams): Record<string, string | number> | undefined {
  if (!params) return undefined;
  const q: Record<string, string | number> = {};
  if (params.from != null && params.from !== '') q.from = params.from;
  if (params.to != null && params.to !== '') q.to = params.to;
  if (params.bucket != null && params.bucket !== '') q.bucket = params.bucket;
  return Object.keys(q).length ? q : undefined;
}

/** GET /api/analytics/pipeline/summary — enterprise telemetry window */
export async function getAnalyticsPipelineSummary(
  params?: AnalyticsWindowParams,
  signal?: AbortSignal
): Promise<JsonRecord> {
  return apiGet<JsonRecord>('/api/analytics/pipeline/summary', windowParams(params), signal);
}

export async function getAnalyticsConfidenceTrends(
  params?: AnalyticsWindowParams,
  signal?: AbortSignal
): Promise<JsonRecord> {
  return apiGet<JsonRecord>('/api/analytics/pipeline/confidence-trends', windowParams(params), signal);
}

export async function getAnalyticsStageLatencies(
  params?: AnalyticsWindowParams,
  signal?: AbortSignal
): Promise<JsonRecord> {
  return apiGet<JsonRecord>('/api/analytics/pipeline/stage-latencies', windowParams(params), signal);
}

export async function getAnalyticsTokenUsage(
  params?: AnalyticsWindowParams,
  signal?: AbortSignal
): Promise<JsonRecord> {
  return apiGet<JsonRecord>('/api/analytics/pipeline/token-usage', windowParams(params), signal);
}

export async function getAnalyticsPipelineFailures(
  params?: AnalyticsWindowParams,
  signal?: AbortSignal
): Promise<JsonRecord> {
  return apiGet<JsonRecord>('/api/analytics/pipeline/failures', windowParams(params), signal);
}

export async function getAnalyticsHitl(params?: AnalyticsWindowParams, signal?: AbortSignal): Promise<JsonRecord> {
  return apiGet<JsonRecord>('/api/analytics/hitl', windowParams(params), signal);
}

export async function getAnalyticsFeedbackQuality(
  params?: AnalyticsWindowParams,
  signal?: AbortSignal
): Promise<JsonRecord> {
  return apiGet<JsonRecord>('/api/analytics/feedback/quality', windowParams(params), signal);
}

export async function getAnalyticsRetrievalQuality(
  params?: AnalyticsWindowParams,
  signal?: AbortSignal
): Promise<JsonRecord> {
  return apiGet<JsonRecord>('/api/analytics/feedback/retrieval-quality', windowParams(params), signal);
}
