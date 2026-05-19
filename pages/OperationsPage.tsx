import React, { useCallback, useEffect, useState } from 'react';
import { getGovernanceSummary, getGovernancePending } from '../services/governanceApi';
import { getPendingHitlReviews } from '../services/hitlApi';
import { getAnalyticsPipelineSummary } from '../services/analyticsPipelineApi';
import { getThresholdProfiles } from '../services/thresholdsApi';
import { runIntegrationProbes, type IntegrationProbeResult } from '../services/integrationProbe';
import { getApiDisplayUrl } from '../services/apiClient';
import { getUserEmail, isMockToken } from '../services/auth';
import type { DocumentGovernanceDto, DocumentGovernanceSummaryDto, HitlReviewDto, ThresholdProfileDto } from '../types/api';
import type { JsonRecord } from '../types/api';

type TabId = 'hitl' | 'governance' | 'analytics' | 'connectivity';

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function OperationsPage(): React.ReactElement {
  const [tab, setTab] = useState<TabId>('hitl');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [hitl, setHitl] = useState<HitlReviewDto[]>([]);
  const [govSummary, setGovSummary] = useState<DocumentGovernanceSummaryDto | null>(null);
  const [govPending, setGovPending] = useState<DocumentGovernanceDto[]>([]);
  const [pipeline, setPipeline] = useState<JsonRecord | null>(null);
  const [thresholds, setThresholds] = useState<ThresholdProfileDto[]>([]);
  const [probes, setProbes] = useState<IntegrationProbeResult[]>([]);
  const [probeMeta, setProbeMeta] = useState<{ baseUrl: string; passed: number; failed: number } | null>(null);

  const loadTab = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'hitl') {
        setHitl(await getPendingHitlReviews(1, 25));
      } else if (tab === 'governance') {
        const [summary, pending] = await Promise.all([getGovernanceSummary(), getGovernancePending(1, 20)]);
        setGovSummary(summary);
        setGovPending(pending);
      } else if (tab === 'analytics') {
        const [pipe, profs] = await Promise.all([getAnalyticsPipelineSummary(), getThresholdProfiles()]);
        setPipeline(pipe);
        setThresholds(profs);
      } else {
        const result = await runIntegrationProbes();
        setProbes(result.results);
        setProbeMeta({ baseUrl: result.baseUrl, passed: result.passed, failed: result.failed });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const tabs: { id: TabId; label: string }[] = [
    { id: 'hitl', label: 'HITL queue' },
    { id: 'governance', label: 'Governance' },
    { id: 'analytics', label: 'Pipeline and thresholds' },
    { id: 'connectivity', label: 'API connectivity' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 w-full">
      <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Operations</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            HITL, governance, pipeline analytics, and API probes —{' '}
            <code className="text-xs bg-slate-100 dark:bg-slate-800 px-1 rounded">{getApiDisplayUrl()}</code>
          </p>
          <p className="text-xs text-slate-400 mt-2">
            {getUserEmail() ?? 'No email'}
            {isMockToken() ? ' · dev (X-User-Email)' : ' · JWT bearer'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadTab()}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-[#240A6B] text-white text-sm font-bold disabled:opacity-60"
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              tab === t.id ? 'bg-[#E9E4F5] text-[#240A6B]' : 'bg-white dark:bg-slate-900 border border-slate-200 text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}
      {loading && <p className="text-sm text-slate-500 mb-4">Loading…</p>}

      {tab === 'hitl' && !loading && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 overflow-hidden">
          {hitl.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No pending HITL reviews.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {hitl.map((r) => (
                <li key={r.id} className="p-4">
                  <p className="font-semibold text-sm truncate">{r.originalQuery}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {String(r.status)} · {formatWhen(r.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'governance' && !loading && govSummary && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(
              [
                ['Pending', govSummary.pendingApproval],
                ['Approved', govSummary.approved],
                ['Rejected', govSummary.rejected],
                ['Expiring', govSummary.expiringSoon],
              ] as const
            ).map(([label, val]) => (
              <div key={label} className="rounded-xl border p-4 bg-white dark:bg-slate-900">
                <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                <p className="text-2xl font-bold">{val}</p>
              </div>
            ))}
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border">
            <h3 className="px-4 py-3 font-bold text-sm border-b">Pending documents</h3>
            {govPending.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">None pending.</p>
            ) : (
              <ul className="divide-y">
                {govPending.map((d) => (
                  <li key={d.id} className="px-4 py-3 text-sm">
                    {d.fileName || d.documentId}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'analytics' && !loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl border p-4">
            <h3 className="font-bold text-sm mb-3">Pipeline summary</h3>
            <pre className="text-xs overflow-auto max-h-64 bg-slate-50 p-3 rounded-lg">
              {JSON.stringify(pipeline ?? {}, null, 2)}
            </pre>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border p-4">
            <h3 className="font-bold text-sm mb-3">Thresholds ({thresholds.length})</h3>
            <ul className="text-xs space-y-2 max-h-64 overflow-auto">
              {thresholds.map((p, i) => (
                <li key={p.id ?? i}>
                  {p.domain ?? '?'} · v{p.version ?? '?'}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'connectivity' && !loading && probeMeta && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border overflow-hidden">
          <div className="px-4 py-3 border-b text-sm font-bold">
            {probeMeta.passed} passed · {probeMeta.failed} failed
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-400">
                <th className="px-4 py-2 text-left">Endpoint</th>
                <th className="px-4 py-2 text-left">Result</th>
                <th className="px-4 py-2 text-left">ms</th>
              </tr>
            </thead>
            <tbody>
              {probes.map((p) => (
                <tr key={p.route} className="border-t">
                  <td className="px-4 py-2">
                    <span className="font-medium">{p.name}</span>
                    <span className="block text-xs text-slate-400">{p.route}</span>
                  </td>
                  <td className={`px-4 py-2 font-semibold ${p.ok ? 'text-green-600' : 'text-red-600'}`}>
                    {p.ok ? 'OK' : p.message}
                  </td>
                  <td className="px-4 py-2 text-slate-500">{p.durationMs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default OperationsPage;
