import React, { useCallback, useEffect, useState } from 'react';
import { getGovernanceSummary, getGovernancePending } from '../services/governanceApi';
import { getPendingHitlReviews, resolveHitlReview, createGoldenAnswer } from '../services/hitlApi';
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
    const d = new Date(iso);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  } catch {
    return iso;
  }
}

const TRIGGER_REASONS: Record<string, string> = {
  '0': 'High Confidence',
  '1': 'Moderate Confidence',
  '2': 'Low Intent Confidence',
  '3': 'High Ambiguity',
  '4': 'Multiple Valid Intents',
  '5': 'Conflicting Sources',
  '6': 'High Risk Low Confidence',
  '7': 'No Approved Source',
  '8': 'Sensitive Topic',
  '9': 'Domain Threshold Breached',
  '10': 'Outdated Content'
};

function formatTriggerReason(reason: number | string): string {
  const key = String(reason);
  return TRIGGER_REASONS[key] || key;
}

// ── Components ─────────────────────────────────────────────────────────────

function HitlReviewDrawer({ review, onClose, onRefresh }: { review: HitlReviewDto; onClose: () => void; onRefresh: () => void }) {
  const [topic, setTopic] = useState(review.originalQuery || '');
  const [expirationMonths, setExpirationMonths] = useState<number>(6);
  const [overrideAnswer, setOverrideAnswer] = useState(review.overrideAnswer || '');
  const [notes, setNotes] = useState(review.resolutionNotes || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (resolution: 'Approve' | 'Reject' | 'Revise') => {
    setSaving(true);
    try {
      if (resolution === 'Revise') {
        // Create Golden Answer
        await createGoldenAnswer({
          reviewId: review.id,
          overrideAnswer: overrideAnswer,
          topic: topic,
          expirationMonths: expirationMonths
        });
      }
      
      // Mark review as resolved
      await resolveHitlReview(review.id, {
        resolutionType: resolution,
        overrideAnswer: resolution === 'Revise' ? overrideAnswer : null,
        resolutionNotes: notes
      });

      onRefresh();
      onClose();
    } catch (e: any) {
      alert(`Error saving: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose}>
      <div 
        className="w-full max-w-3xl bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right-8 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 flex items-center justify-center border border-orange-200 dark:border-orange-800/50">
              <span className="material-symbols-outlined text-[20px]">manage_accounts</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Human-in-the-Loop Review</h2>
              <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 font-medium">
                <span className="uppercase tracking-widest">{review.id.split('-')[0]}</span>
                <span className="size-1 rounded-full bg-slate-300"></span>
                <span>Trigger: {formatTriggerReason(review.triggerReason)}</span>
                {review.slaBreached && (
                  <>
                    <span className="size-1 rounded-full bg-red-400"></span>
                    <span className="text-red-500 font-bold">SLA BREACHED</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="size-8 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          {/* Query & Confidence */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 bg-[#F8F9FC] dark:bg-slate-800/40 rounded-xl p-5 border border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 mb-3">
                <span className="material-symbols-outlined text-sm text-indigo-600">contact_support</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Original Query</span>
              </div>
              <p className="text-[15px] font-medium text-slate-900 dark:text-slate-100 italic leading-relaxed">
                "{review.originalQuery}"
              </p>
              <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Requested by: <span className="text-slate-700 dark:text-slate-300">{review.requestedByEmail}</span></span>
                <span>{formatWhen(review.createdAt || '')}</span>
              </div>
            </div>

          {/* AI Reasoning / Sources Removed as per Redesign */}
          </div>

          {/* Admin Override Action */}
          <div className="bg-indigo-50/50 dark:bg-indigo-900/10 rounded-xl border border-indigo-100 dark:border-indigo-800/50 p-5">
            <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-100 mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-indigo-600 text-[18px]">edit_note</span>
              Response Override & Future Learning
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Topic / Intent Phrase</label>
                <input 
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="The intent phrase that will trigger this answer..."
                  className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-indigo-600/70 dark:text-indigo-400/70 mb-1.5">Approved Response (Golden Record)</label>
                <textarea 
                  value={overrideAnswer}
                  onChange={(e) => setOverrideAnswer(e.target.value)}
                  placeholder="Enter the correct response. This will be stored for future semantic matching..."
                  className="w-full min-h-[100px] p-3 text-sm bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700/50 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-y shadow-sm"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Internal Governance Notes</label>
                  <input 
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Reasoning for this override (optional)"
                    className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Expiration</label>
                  <select
                    value={expirationMonths}
                    onChange={(e) => setExpirationMonths(Number(e.target.value))}
                    className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
                  >
                    <option value={1}>1 Month</option>
                    <option value={3}>3 Months</option>
                    <option value={6}>6 Months</option>
                    <option value={12}>1 Year</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <button 
            disabled={saving}
            onClick={() => handleSave('Reject')}
            className="px-4 py-2 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors disabled:opacity-50"
          >
            Reject Query
          </button>
          
          <div className="flex gap-2">
            <button 
              disabled={saving}
              onClick={() => handleSave('Approve')}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors shadow-sm disabled:opacity-50"
            >
              Approve Original
            </button>
            <button 
              disabled={saving || !overrideAnswer}
              onClick={() => handleSave('Revise')}
              className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-md shadow-indigo-600/20 disabled:opacity-50 flex items-center gap-2"
            >
              {saving ? <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <span className="material-symbols-outlined text-[16px]">save</span>}
              Save as Golden Answer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


function OperationsPage(): React.ReactElement {
  const [tab, setTab] = useState<TabId>('hitl');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [hitl, setHitl] = useState<HitlReviewDto[]>([]);
  const [selectedReview, setSelectedReview] = useState<HitlReviewDto | null>(null);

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

  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'hitl', label: 'HITL Review Center', icon: 'manage_accounts' },
    { id: 'governance', label: 'Governance & Policies', icon: 'gavel' },
    { id: 'analytics', label: 'AI Pipeline Thresholds', icon: 'tune' },
    { id: 'connectivity', label: 'API Connectivity Probe', icon: 'api' },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 sm:py-8 w-full animate-in fade-in duration-500">
      
      {/* Premium Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">Operations Control</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Enterprise Operations</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Human-in-the-loop overrides, policy governance, AI threshold tuning, and system probes.
          </p>
        </div>
        
        <div className="flex flex-col items-end gap-3">
          <div className="flex items-center gap-3 text-xs font-semibold text-slate-500 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald-500 animate-pulse"></span> {getApiDisplayUrl().split('//').pop()}</span>
            <span className="w-px h-3 bg-slate-300 dark:bg-slate-700"></span>
            <span className="truncate max-w-[150px]">{getUserEmail() ?? 'Admin'}</span>
          </div>
          <button
            type="button"
            onClick={() => loadTab()}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-white text-xs font-bold transition-all disabled:opacity-60 shadow-lg shadow-slate-900/10"
          >
            <span className={`material-symbols-outlined text-[18px] ${loading ? 'animate-spin' : ''}`}>sync</span>
            {loading ? 'Syncing...' : 'Force Sync'}
          </button>
        </div>
      </div>

      {/* Modern Tabs */}
      <div className="flex overflow-x-auto custom-scrollbar gap-2 mb-8 border-b border-slate-200 dark:border-slate-800 pb-px">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all whitespace-nowrap ${
              tab === t.id 
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400' 
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900/50'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 flex items-center gap-3 text-red-700 dark:text-red-400">
          <span className="material-symbols-outlined">error</span>
          <p className="text-sm font-semibold">{error}</p>
        </div>
      )}

      {/* ── HITL Tab ── */}
      {tab === 'hitl' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-lg">Pending Review Queue</h3>
            <div className="text-xs font-bold bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full text-slate-600 dark:text-slate-400">
              {(Array.isArray(hitl) ? hitl : []).length} Items Require Attention
            </div>
          </div>
          
          {loading ? (
            <div className="p-16 flex flex-col items-center justify-center text-slate-500 gap-4">
              <div className="size-8 border-[3px] border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
              <p className="text-sm font-semibold">Scanning AI intervention queues...</p>
            </div>
          ) : (Array.isArray(hitl) ? hitl : []).length === 0 ? (
            <div className="p-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-dashed flex flex-col items-center justify-center text-slate-500 gap-3">
              <span className="material-symbols-outlined text-4xl text-emerald-500/50">verified</span>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Queue is Clear</p>
              <p className="text-xs">No pending human-in-the-loop escalations.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {(Array.isArray(hitl) ? hitl : []).map((r) => (
                <div 
                  key={r.id} 
                  onClick={() => setSelectedReview(r)}
                  className="group bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-700/50 transition-all cursor-pointer flex flex-col sm:flex-row gap-4 justify-between sm:items-center"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1.5">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                        r.slaBreached 
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' 
                          : 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                      }`}>
                        {r.slaBreached ? 'SLA Breached' : 'Pending Review'}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">{r.id.split('-')[0]}</span>
                    </div>
                    <p className="font-bold text-[15px] text-slate-900 dark:text-white truncate">"{r.originalQuery}"</p>
                    <div className="flex items-center gap-4 mt-2 text-[11px] font-medium text-slate-500">
                      <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[14px]">person</span> {r.requestedByEmail}</span>
                      <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[14px]">schedule</span> {formatWhen(r.createdAt || '')}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-6 shrink-0 border-t sm:border-t-0 sm:border-l border-slate-100 dark:border-slate-800 pt-4 sm:pt-0 sm:pl-6">
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Trigger</span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">{formatTriggerReason(r.triggerReason)}</span>
                    </div>
                    <button className="size-8 rounded-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                      <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Governance Tab ── */}
      {tab === 'governance' && !loading && govSummary && (
        <div className="space-y-6 animate-in fade-in">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {(
              [
                ['Pending Approval', govSummary.pendingApproval, 'hourglass_empty', 'text-amber-500'],
                ['Approved Policies', govSummary.approved, 'verified', 'text-emerald-500'],
                ['Rejected Items', govSummary.rejected, 'cancel', 'text-rose-500'],
                ['Expiring Soon', govSummary.expiringSoon, 'warning', 'text-orange-500'],
              ] as const
            ).map(([label, val, icon, color]) => (
              <div key={label} className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 bg-white dark:bg-slate-900 shadow-sm flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{label}</p>
                  <span className={`material-symbols-outlined text-[18px] ${color}`}>{icon}</span>
                </div>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-white">{val}</p>
              </div>
            ))}
          </div>
          
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Governance Audit Trail</h3>
              <button className="text-xs font-bold text-indigo-600 hover:underline">View Full Registry</button>
            </div>
            {(!Array.isArray(govPending) || govPending.length === 0) ? (
              <div className="p-12 text-center flex flex-col items-center gap-3 text-slate-500">
                <span className="material-symbols-outlined text-3xl opacity-50">gavel</span>
                <p className="text-sm font-semibold">No pending governance documents.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {govPending.map((d) => (
                  <li key={d.id} className="px-5 py-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-slate-400">description</span>
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{d.fileName || d.documentId}</span>
                    </div>
                    <button className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-md hover:bg-indigo-100 transition-colors">Review</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ── Analytics Tab ── */}
      {tab === 'analytics' && !loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-indigo-500 text-[18px]">analytics</span>
                Pipeline Summary Matrix
              </h3>
            </div>
            <div className="p-5 flex-1 bg-[#F8F9FC] dark:bg-slate-950">
              <pre className="text-[11px] font-mono text-slate-600 dark:text-slate-400 overflow-auto max-h-[400px] custom-scrollbar">
                {JSON.stringify(pipeline ?? {}, null, 2)}
              </pre>
            </div>
          </div>
          
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-500 text-[18px]">tune</span>
                Threshold Profiles
              </h3>
              <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded">{(Array.isArray(thresholds) ? thresholds : []).length} Active</span>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 p-2 max-h-[400px] overflow-y-auto custom-scrollbar">
              {(!Array.isArray(thresholds) || thresholds.length === 0) ? (
                <div className="p-8 text-center text-slate-500 text-sm">No profiles found.</div>
              ) : thresholds.map((p, i) => (
                <li key={p.id ?? i} className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg flex items-center justify-between transition-colors cursor-pointer">
                  <div className="flex items-center gap-3">
                    <div className="size-8 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 font-bold text-xs border border-slate-200 dark:border-slate-700">
                      v{p.version ?? '?'}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{p.domain ?? 'Global Default'}</p>
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">ID: {p.id?.split('-')[0]}</p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-slate-300 text-[18px]">chevron_right</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ── Connectivity Tab ── */}
      {tab === 'connectivity' && !loading && probeMeta && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm animate-in fade-in">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex justify-between items-center">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-indigo-500 text-[18px]">hub</span>
              Integration Probes
            </h3>
            <div className="flex gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-100 text-emerald-700 px-2 py-1 rounded-md">{probeMeta.passed} Passed</span>
              {probeMeta.failed > 0 && <span className="text-[10px] font-black uppercase tracking-widest bg-red-100 text-red-700 px-2 py-1 rounded-md">{probeMeta.failed} Failed</span>}
            </div>
          </div>
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                  <th className="px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500">Service Endpoint</th>
                  <th className="px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500">Status</th>
                  <th className="px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500 text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(Array.isArray(probes) ? probes : []).map((p) => (
                  <tr key={p.route} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <span className="font-bold text-slate-800 dark:text-slate-200 text-sm block">{p.name}</span>
                      <span className="text-[11px] font-mono text-slate-500 mt-0.5 block">{p.route}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${p.ok ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>
                        <span className={`size-1.5 rounded-full ${p.ok ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                        {p.ok ? 'Operational' : p.message}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-500">
                      {p.durationMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedReview && (
        <HitlReviewDrawer review={selectedReview} onClose={() => setSelectedReview(null)} onRefresh={loadTab} />
      )}

    </div>
  );
}

export default OperationsPage;
