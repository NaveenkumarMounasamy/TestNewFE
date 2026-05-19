import { apiHealth, getApiBaseUrl } from './apiClient';
import { getDashboardSummary } from './dashboardApi';
import { getSessions } from './chatApi';
import { getFiles } from './filesApi';
import { getEngineRules } from './rulesApi';
import { getPendingHitlReviews } from './hitlApi';
import { getGovernanceSummary } from './governanceApi';
import { getAnalyticsPipelineSummary } from './analyticsPipelineApi';
import { getThresholdProfiles } from './thresholdsApi';

export interface IntegrationProbeResult {
  name: string;
  route: string;
  ok: boolean;
  status?: number;
  message: string;
  durationMs: number;
}

async function probe(name: string, route: string, fn: () => Promise<unknown>): Promise<IntegrationProbeResult> {
  const start = performance.now();
  try {
    await fn();
    return {
      name,
      route,
      ok: true,
      message: 'OK',
      durationMs: Math.round(performance.now() - start),
    };
  } catch (e) {
    const err = e as { status?: number; message?: string };
    return {
      name,
      route,
      ok: false,
      status: err.status,
      message: err.message ?? 'Failed',
      durationMs: Math.round(performance.now() - start),
    };
  }
}

/** Runs a quick connectivity matrix against the configured API base URL. */
export async function runIntegrationProbes(): Promise<{
  baseUrl: string;
  results: IntegrationProbeResult[];
  passed: number;
  failed: number;
}> {
  const baseUrl = getApiBaseUrl();
  const results = await Promise.all([
    probe('Health', 'GET /health', () => apiHealth()),
    probe('Dashboard', 'GET /api/Dashboard/summary', () => getDashboardSummary()),
    probe('Chat summary', 'GET /api/Dashboard/chat-summary', () =>
      import('./dashboardApi').then((m) => m.getChatSummary('2025-05-01', '2025-05-31'))),
    probe('Chat sessions', 'GET /api/Chat/sessions', () => getSessions(1, 5)),
    probe('Files', 'GET /api/Files', () => getFiles(1, 5)),
    probe('Rules', 'GET /api/Rules', () => getEngineRules()),
    probe('HITL pending', 'GET /api/Hitl/reviews/pending', () => getPendingHitlReviews(1, 10)),
    probe('Governance', 'GET /api/governance/summary', () => getGovernanceSummary()),
    probe('Analytics pipeline', 'GET /api/analytics/pipeline/summary', () => getAnalyticsPipelineSummary()),
    probe('Thresholds', 'GET /api/thresholds', () => getThresholdProfiles()),
  ]);

  const passed = results.filter((r) => r.ok).length;
  return { baseUrl, results, passed, failed: results.length - passed };
}
