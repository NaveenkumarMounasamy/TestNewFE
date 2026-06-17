import React, { useCallback, useEffect, useState } from 'react';
import { 
  getGovernanceSummary, 
  getGovernancePending, 
  getGovernanceExpiringSoon,
  getGovernanceByDocumentId,
  submitGovernanceDocument,
  approveGovernanceDocument, 
  rejectGovernanceDocument, 
  revokeGovernanceDocument 
} from '../services/governanceApi';
import { getFiles } from '../services/filesApi';
import { getPendingHitlReviews, resolveHitlReview, createGoldenAnswer } from '../services/hitlApi';
import { getAnalyticsPipelineSummary } from '../services/analyticsPipelineApi';
import { 
  getThresholdProfiles, 
  createThresholdProfile, 
  updateThresholdProfile, 
  activateThresholdProfile, 
  archiveThresholdProfile, 
  validateThresholdProfile, 
  reloadThresholdCache 
} from '../services/thresholdsApi';
import { runIntegrationProbes, type IntegrationProbeResult } from '../services/integrationProbe';
import { getApiDisplayUrl } from '../services/apiClient';
import { getUserEmail, isMockToken } from '../services/auth';
import type { DocumentGovernanceDto, DocumentGovernanceSummaryDto, HitlReviewDto, ThresholdProfileDto, FileItem } from '../types/api';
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
              Save Revision
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function GovReviewDrawer({ 
  document, 
  onClose, 
  onRefresh 
}: { 
  document: DocumentGovernanceDto; 
  onClose: () => void; 
  onRefresh: () => void;
}) {
  const formatDateForInput = (iso?: string | null): string => {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return d.toISOString().split('T')[0];
    } catch {
      return '';
    }
  };

  const [notes, setNotes] = useState(document.approvalNotes || '');
  const [authorityLevel, setAuthorityLevel] = useState<number>(document.authorityLevel || 1);
  const [expiresAt, setExpiresAt] = useState<string>(formatDateForInput(document.expiresAt));
  const [saving, setSaving] = useState(false);

  const status = document.approvalStatus ?? 0;

  const handleApprove = async () => {
    setSaving(true);
    try {
      await approveGovernanceDocument(document.id, {
        approvalNotes: notes || 'Approved via control panel',
        authorityLevelOverride: authorityLevel,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null
      });
      onRefresh();
      onClose();
    } catch (e: any) {
      alert(`Error approving/updating: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleReject = async () => {
    if (!notes.trim()) {
      alert('Rejection reason is required.');
      return;
    }
    setSaving(true);
    try {
      await rejectGovernanceDocument(document.id, {
        rejectionReason: notes
      });
      onRefresh();
      onClose();
    } catch (e: any) {
      alert(`Error rejecting: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    if (!notes.trim()) {
      alert('Revocation reason is required.');
      return;
    }
    setSaving(true);
    try {
      await revokeGovernanceDocument(document.id, notes);
      onRefresh();
      onClose();
    } catch (e: any) {
      alert(`Error revoking: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const statusLabels: Record<number, { label: string; className: string }> = {
    0: { label: 'Pending Approval', className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200' },
    1: { label: 'Approved', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200' },
    2: { label: 'Rejected', className: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400 border-rose-200' },
    3: { label: 'Expired', className: 'bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-400 border-slate-200' },
    4: { label: 'Revoked', className: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-200' }
  };

  const currentStatus = statusLabels[status] || { label: 'Unknown', className: 'bg-slate-100 text-slate-850' };

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose}>
      <div 
        className="w-full max-w-2xl bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right-8 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-200 dark:border-indigo-800/50">
              <span className="material-symbols-outlined text-[20px]">gavel</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Policy Governance Review</h2>
              <div className="flex items-center gap-2 mt-0.5 text-xs font-semibold">
                <span className={`px-2 py-0.5 rounded border text-[9px] uppercase tracking-wider ${currentStatus.className}`}>
                  {currentStatus.label}
                </span>
                <span className="text-slate-450">ID: {document.id.split('-')[0]}</span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="size-8 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-5 border border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex justify-between text-xs">
              <span className="font-bold text-slate-400 uppercase tracking-wider">Document Name</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{document.fileName}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="font-bold text-slate-400 uppercase tracking-wider">Domain / Tag</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{document.domain || 'GLOBAL'}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="font-bold text-slate-400 uppercase tracking-wider">Title</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{document.title || '-'}</span>
            </div>
            {document.createdAt && (
              <div className="flex justify-between text-xs">
                <span className="font-bold text-slate-400 uppercase tracking-wider">Submitted On</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{formatWhen(document.createdAt)}</span>
              </div>
            )}
            {document.rejectionReason && (
              <div className="flex flex-col gap-1 text-xs pt-2 border-t border-slate-200 dark:border-slate-700">
                <span className="font-bold text-rose-500 uppercase tracking-wider">Prior Rejection Reason</span>
                <span className="font-medium text-slate-700 dark:text-slate-350">{document.rejectionReason}</span>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                {status === 0 ? 'Review Notes / Justification' : status === 1 ? 'Reason for Revocation' : 'Notes'}
              </label>
              <textarea 
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  status === 0 
                    ? 'Enter approval details or rejection reasons...' 
                    : status === 1 
                      ? 'Why is this document policy being revoked from the active knowledge base?' 
                      : 'Audit logs notes...'
                }
                className="w-full min-h-[100px] p-3 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-y shadow-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Authority Level</label>
                <select 
                  value={authorityLevel}
                  onChange={(e) => setAuthorityLevel(Number(e.target.value))}
                  className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
                >
                  <option value={1}>Level 1 (Standard Policy)</option>
                  <option value={2}>Level 2 (Departmental/Confidential)</option>
                  <option value={3}>Level 3 (Executive Guidelines)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Expiration Date (Optional)</label>
                <input 
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full p-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <button 
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 rounded-lg transition-colors border border-slate-200 dark:border-slate-750 bg-white"
          >
            Close
          </button>
          
          <div className="flex gap-2">
            {status === 0 && (
              <>
                <button 
                  disabled={saving}
                  onClick={handleReject}
                  className="px-4 py-2 text-xs font-bold text-red-655 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors disabled:opacity-50"
                >
                  Reject Policy
                </button>
                <button 
                  disabled={saving}
                  onClick={handleApprove}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-all shadow-md shadow-emerald-600/10 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {saving ? <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <span className="material-symbols-outlined text-[16px]">verified</span>}
                  Approve Policy
                </button>
              </>
            )}
            {status === 1 && (
              <>
                <button 
                  disabled={saving}
                  onClick={handleApprove}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-650 hover:bg-indigo-700 rounded-lg transition-all shadow-md shadow-indigo-600/10 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {saving ? <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <span className="material-symbols-outlined text-[16px]">edit</span>}
                  Update Details
                </button>
                <button 
                  disabled={saving}
                  onClick={handleRevoke}
                  className="px-5 py-2 text-xs font-bold text-white bg-rose-650 hover:bg-rose-700 rounded-lg transition-colors shadow-md shadow-rose-600/10 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {saving ? <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <span className="material-symbols-outlined text-[16px]">cancel</span>}
                  Revoke Approval
                </button>
              </>
            )}
            {(status === 2 || status === 3 || status === 4) && (
              <button 
                disabled={saving}
                onClick={handleApprove}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-650 hover:bg-emerald-750 rounded-lg transition-all shadow-md shadow-emerald-600/10 disabled:opacity-50 flex items-center gap-1.5"
              >
                {saving ? <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <span className="material-symbols-outlined text-[16px]">check_circle</span>}
                Re-Approve / Restore Policy
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GovSubmitDrawer({ 
  onClose, 
  onRefresh,
  preselectedFileId,
  preselectedFileName
}: { 
  onClose: () => void; 
  onRefresh: () => void;
  preselectedFileId?: string;
  preselectedFileName?: string;
}) {
  const [files, setFiles] = useState<any[]>([]);
  const [selectedFileId, setSelectedFileId] = useState(preselectedFileId || '');
  const [selectedFileName, setSelectedFileName] = useState(preselectedFileName || '');
  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState('Global');
  const [topic, setTopic] = useState('');
  const [sourceType, setSourceType] = useState('PDF');
  const [authorityLevel, setAuthorityLevel] = useState<number>(1);
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!preselectedFileId) {
      setLoadingFiles(true);
      getFiles(1, 100)
        .then((res) => {
          setFiles(res.items || []);
          if (res.items && res.items.length > 0) {
            setSelectedFileId(res.items[0].id);
            setSelectedFileName(res.items[0].fileName);
          }
        })
        .catch((e) => console.error('Failed to load files for governance', e))
        .finally(() => setLoadingFiles(false));
    }
  }, [preselectedFileId]);

  const handleSelectFile = (fileId: string) => {
    setSelectedFileId(fileId);
    const f = files.find(x => x.id === fileId);
    if (f) setSelectedFileName(f.fileName);
  };

  const handleSave = async () => {
    if (!selectedFileId) {
      alert('Please select a file.');
      return;
    }
    setSaving(true);
    try {
      await submitGovernanceDocument({
        documentId: selectedFileId,
        fileName: selectedFileName,
        title: title || selectedFileName,
        domain: domain,
        topic: topic || undefined,
        sourceType: sourceType || undefined,
        authorityLevel: authorityLevel,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null
      });
      onRefresh();
      onClose();
    } catch (e: any) {
      alert(`Error submitting governance document: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose}>
      <div 
        className="w-full max-w-2xl bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right-8 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-200 dark:border-indigo-800/50">
              <span className="material-symbols-outlined text-[20px]">post_add</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Submit Policy Document</h2>
              <p className="text-xs text-slate-500 font-medium">Add document to active pipeline governance</p>
            </div>
          </div>
          <button onClick={onClose} className="size-8 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Select Document</label>
              {preselectedFileId ? (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {selectedFileName}
                </div>
              ) : loadingFiles ? (
                <div className="p-3 text-xs text-slate-500 flex items-center gap-2 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <div className="size-4 border-2 border-slate-350 border-t-indigo-600 rounded-full animate-spin"></div>
                  Loading uploaded documents...
                </div>
              ) : (
                <select
                  value={selectedFileId}
                  onChange={(e) => handleSelectFile(e.target.value)}
                  className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  <option value="">-- Select a document --</option>
                  {files.map(f => (
                    <option key={f.id} value={f.id}>{f.fileName}</option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Policy Title</label>
              <input 
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter user-friendly title (e.g. Employee Travel Policy 2026)"
                className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Domain</label>
                <select 
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm font-medium text-slate-850 dark:text-slate-200"
                >
                  <option value="Global">Global</option>
                  <option value="HR">HR</option>
                  <option value="Legal">Legal</option>
                  <option value="IT">IT</option>
                  <option value="Finance">Finance</option>
                  <option value="Operations">Operations</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Source Type</label>
                <input 
                  type="text"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                  placeholder="e.g. PDF, Word, Web"
                  className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Specific Topic / Tag (Optional)</label>
              <input 
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Travel Expenses"
                className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Authority Level</label>
                <select 
                  value={authorityLevel}
                  onChange={(e) => setAuthorityLevel(Number(e.target.value))}
                  className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm font-medium text-slate-850 dark:text-slate-200"
                >
                  <option value={1}>Level 1 (Standard)</option>
                  <option value={2}>Level 2 (Departmental)</option>
                  <option value={3}>Level 3 (Executive)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Expiration Date</label>
                <input 
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full p-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm font-medium text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <button 
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 rounded-lg border border-slate-200 dark:border-slate-750 bg-white"
          >
            Cancel
          </button>
          
          <button 
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2 text-xs font-bold text-white bg-indigo-650 hover:bg-indigo-700 rounded-lg transition-colors shadow-md disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <span className="material-symbols-outlined text-[16px]">publish</span>}
            Submit Policy
          </button>
        </div>
      </div>
    </div>
  );
}

function PolicyLookupSection({
  onEditDoc,
  onSubmitNewDoc
}: {
  onEditDoc: (doc: DocumentGovernanceDto) => void;
  onSubmitNewDoc: (fileId: string, fileName: string) => void;
}) {
  const [files, setFiles] = useState<any[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [selectedFileId, setSelectedFileId] = useState('');
  const [loadingRecord, setLoadingRecord] = useState(false);
  const [record, setRecord] = useState<DocumentGovernanceDto | null>(null);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    setLoadingFiles(true);
    getFiles(1, 100)
      .then(res => setFiles(res.items || []))
      .catch(e => console.error('Error fetching files', e))
      .finally(() => setLoadingFiles(false));
  }, []);

  const handleLookup = async (fileId: string) => {
    setSelectedFileId(fileId);
    if (!fileId) {
      setRecord(null);
      setSearched(false);
      return;
    }
    setLoadingRecord(true);
    setSearched(true);
    try {
      const res = await getGovernanceByDocumentId(fileId);
      setRecord(res);
    } catch (e: any) {
      setRecord(null);
    } finally {
      setLoadingRecord(false);
    }
  };

  const selectedFile = files.find(f => f.id === selectedFileId);

  const getStatusLabel = (status?: number) => {
    const statusLabels: Record<number, { label: string; className: string }> = {
      0: { label: 'Pending Approval', className: 'bg-amber-50 text-amber-700 border-amber-250 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/50' },
      1: { label: 'Approved', className: 'bg-emerald-50 text-emerald-700 border-emerald-250 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/50' },
      2: { label: 'Rejected', className: 'bg-rose-50 text-rose-700 border-rose-250 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/50' },
      3: { label: 'Expired', className: 'bg-slate-50 text-slate-700 border-slate-250 dark:bg-slate-900/20 dark:text-slate-400 dark:border-slate-800' },
      4: { label: 'Revoked', className: 'bg-red-50 text-red-700 border-red-250 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/50' }
    };
    return statusLabels[status ?? 0] || { label: 'Unknown', className: 'bg-slate-50 text-slate-700 border-slate-200' };
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-550 mb-1.5">Select KB File</label>
        {loadingFiles ? (
          <div className="p-2.5 text-xs text-slate-500 flex items-center gap-2 bg-slate-50 dark:bg-slate-800 rounded-lg">
            <div className="size-4 border-2 border-slate-300 border-t-indigo-600 rounded-full animate-spin"></div>
            Loading files index...
          </div>
        ) : (
          <select
            value={selectedFileId}
            onChange={(e) => handleLookup(e.target.value)}
            className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-semibold text-slate-850 dark:text-slate-200"
          >
            <option value="">-- Choose a document --</option>
            {files.map(f => (
              <option key={f.id} value={f.id}>{f.fileName}</option>
            ))}
          </select>
        )}
      </div>

      {loadingRecord && (
        <div className="py-6 flex flex-col items-center justify-center text-slate-500 gap-2">
          <div className="size-5 border-2 border-slate-300 border-t-indigo-600 rounded-full animate-spin"></div>
          <span className="text-[10px] font-bold uppercase tracking-widest">Querying lifecycle DB...</span>
        </div>
      )}

      {searched && !loadingRecord && (
        record ? (
          <div className="bg-[#F8F9FC] dark:bg-slate-800/40 rounded-xl p-4 border border-slate-200/60 dark:border-slate-800 space-y-3.5 animate-in fade-in duration-150">
            <div>
              <span className={`px-2 py-0.5 rounded border text-[9px] uppercase tracking-wider font-black ${getStatusLabel(record.approvalStatus).className}`}>
                {getStatusLabel(record.approvalStatus).label}
              </span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100 mt-2 truncate" title={record.title || record.fileName}>
                {record.title || record.fileName}
              </h4>
            </div>

            <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-xs">
              <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Domain</span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold">{record.domain || 'Global'}</span>

              <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Authority Level</span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold">Level {record.authorityLevel ?? 1}</span>

              <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Expires</span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold">
                {record.expiresAt ? new Date(record.expiresAt).toLocaleDateString() : 'Never'}
              </span>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onEditDoc(record)}
                className="flex-1 py-2 text-center text-xs font-bold text-white bg-indigo-650 hover:bg-indigo-700 rounded-lg transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[14px]">edit</span>
                Edit / Manage
              </button>
            </div>
          </div>
        ) : (
          selectedFile && (
            <div className="bg-amber-50/50 dark:bg-amber-950/10 rounded-xl p-4 border border-amber-200/50 space-y-3 animate-in fade-in duration-150 text-center">
              <span className="material-symbols-outlined text-amber-500 text-3xl">gavel</span>
              <p className="text-xs font-bold text-amber-800 dark:text-amber-400">No Policy Configured</p>
              <p className="text-[11px] text-slate-500 leading-normal">
                "{selectedFile.fileName}" has not been submitted for governance review.
              </p>
              <button
                type="button"
                onClick={() => onSubmitNewDoc(selectedFile.id, selectedFile.fileName)}
                className="w-full py-2 text-center text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors shadow-sm"
              >
                Submit to Governance
              </button>
            </div>
          )
        )
      )}
    </div>
  );
}

function ThresholdProfileDrawer({ 
  profile, 
  onClose, 
  onRefresh 
}: { 
  profile: Partial<ThresholdProfileDto> | null;
  onClose: () => void; 
  onRefresh: () => void;
}) {
  const isCreate = !profile?.id;

  const [profileName, setProfileName] = useState(profile?.profileName || '');
  const [description, setDescription] = useState(profile?.description || '');
  const [domain, setDomain] = useState<number>(
    typeof profile?.domain === 'string' ? Number(profile?.domain) : (profile?.domain as number ?? 0)
  );

  const [answerMinIntentConfidence, setAnswerMinIntentConfidence] = useState(profile?.answerMinIntentConfidence ?? 0.75);
  const [answerMaxAmbiguityScore, setAnswerMaxAmbiguityScore] = useState(profile?.answerMaxAmbiguityScore ?? 0.30);
  const [answerMinAnswerabilityScore, setAnswerMinAnswerabilityScore] = useState(profile?.answerMinAnswerabilityScore ?? 0.60);

  const [cautionMinIntentConfidence, setCautionMinIntentConfidence] = useState(profile?.cautionMinIntentConfidence ?? 0.45);
  const [cautionMaxIntentConfidence, setCautionMaxIntentConfidence] = useState(profile?.cautionMaxIntentConfidence ?? 0.75);

  const [clarifyMaxIntentConfidence, setClarifyMaxIntentConfidence] = useState(profile?.clarifyMaxIntentConfidence ?? 0.45);
  const [clarifyMinAmbiguityScore, setClarifyMinAmbiguityScore] = useState(profile?.clarifyMinAmbiguityScore ?? 0.60);

  const [hitlMinRiskLevel, setHitlMinRiskLevel] = useState<number>(
    typeof profile?.hitlMinRiskLevel === 'string' ? Number(profile?.hitlMinRiskLevel) : (profile?.hitlMinRiskLevel as number ?? 2)
  );
  const [hitlMaxIntentConfidence, setHitlMaxIntentConfidence] = useState(profile?.hitlMaxIntentConfidence ?? 0.45);

  const [isDefault, setIsDefault] = useState(profile?.isDefault ?? false);
  const [changeReason, setChangeReason] = useState('');
  
  const [saving, setSaving] = useState(false);
  const [activating, setActivating] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const [validationResult, setValidationResult] = useState<{ isValid: boolean; violations: string[]; warnings: string[] } | null>(null);

  // Validate on edit
  const runValidation = useCallback(async () => {
    try {
      const payload: any = {
        profileName,
        description,
        domain,
        answerMinIntentConfidence,
        answerMaxAmbiguityScore,
        answerMinAnswerabilityScore,
        cautionMinIntentConfidence,
        cautionMaxIntentConfidence,
        clarifyMaxIntentConfidence,
        clarifyMinAmbiguityScore,
        hitlMinRiskLevel,
        hitlMaxIntentConfidence,
        isDefault
      };
      const result = await validateThresholdProfile(payload);
      setValidationResult({
        isValid: !!result.isValid,
        violations: (result.violations as string[]) || [],
        warnings: (result.warnings as string[]) || []
      });
    } catch {
      // ignore validation fetch errors silently
    }
  }, [
    profileName, description, domain,
    answerMinIntentConfidence, answerMaxAmbiguityScore, answerMinAnswerabilityScore,
    cautionMinIntentConfidence, cautionMaxIntentConfidence,
    clarifyMaxIntentConfidence, clarifyMinAmbiguityScore,
    hitlMinRiskLevel, hitlMaxIntentConfidence, isDefault
  ]);

  useEffect(() => {
    runValidation();
  }, [runValidation]);

  const handleSave = async () => {
    if (validationResult && !validationResult.isValid) {
      alert('Cannot save: there are active threshold validation violations.');
      return;
    }
    if (!isCreate && !changeReason.trim()) {
      alert('Change reason is required for updates.');
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        profileName,
        description,
        domain,
        answerMinIntentConfidence,
        answerMaxAmbiguityScore,
        answerMinAnswerabilityScore,
        cautionMinIntentConfidence,
        cautionMaxIntentConfidence,
        clarifyMaxIntentConfidence,
        clarifyMinAmbiguityScore,
        hitlMinRiskLevel,
        hitlMaxIntentConfidence,
        isDefault
      };

      if (isCreate) {
        await createThresholdProfile(payload);
      } else {
        payload.changeReason = changeReason;
        await updateThresholdProfile(profile.id!, payload);
      }
      onRefresh();
      onClose();
    } catch (e: any) {
      alert(`Error saving profile: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async () => {
    if (isCreate || !profile.id) return;
    setActivating(true);
    try {
      await activateThresholdProfile(profile.id);
      onRefresh();
      onClose();
    } catch (e: any) {
      alert(`Error activating: ${e.message}`);
    } finally {
      setActivating(false);
    }
  };

  const handleArchive = async () => {
    if (isCreate || !profile.id) return;
    if (!window.confirm("Are you sure you want to delete/archive this threshold profile? This cannot be undone.")) return;
    setArchiving(true);
    try {
      await archiveThresholdProfile(profile.id);
      onRefresh();
      onClose();
    } catch (e: any) {
      alert(`Error deleting/archiving: ${e.message}`);
    } finally {
      setArchiving(false);
    }
  };

  const domains = [
    { value: 0, label: 'Global' },
    { value: 1, label: 'HR' },
    { value: 2, label: 'Legal' },
    { value: 3, label: 'IT' },
    { value: 4, label: 'Finance' },
    { value: 5, label: 'Operations' }
  ];

  const riskLevels = [
    { value: 0, label: 'Low' },
    { value: 1, label: 'Medium' },
    { value: 2, label: 'High' },
    { value: 3, label: 'Very High' }
  ];

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose}>
      <div 
        className="w-full max-w-2xl bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right-8 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-800/50">
              <span className="material-symbols-outlined text-[20px]">tune</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                {isCreate ? 'Create Threshold Profile' : `Modify Profile: v${profile?.version || '?'}`}
              </h2>
              <p className="text-xs text-slate-500 font-medium">Configure rules evaluation confidence intervals</p>
            </div>
          </div>
          <button onClick={onClose} className="size-8 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          
          {/* Validation Warnings/Errors */}
          {validationResult && (
            <div className="space-y-2">
              {validationResult.violations.map((v, i) => (
                <div key={`v-${i}`} className="p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 flex items-start gap-2 text-xs text-red-700 dark:text-red-400 font-semibold">
                  <span className="material-symbols-outlined text-base shrink-0">error</span>
                  <span>{v}</span>
                </div>
              ))}
              {validationResult.warnings.map((w, i) => (
                <div key={`w-${i}`} className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 flex items-start gap-2 text-xs text-amber-700 dark:text-amber-400 font-semibold">
                  <span className="material-symbols-outlined text-base shrink-0">warning</span>
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Profile Details */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Profile Name</label>
                <input 
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="e.g., Q3 Custom Core thresholds"
                  className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Rule Domain</label>
                <select 
                  value={domain}
                  onChange={(e) => setDomain(Number(e.target.value))}
                  className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
                >
                  {domains.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Profile Description</label>
              <input 
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what these thresholds optimize..."
                className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
              />
            </div>

            <div className="flex items-center gap-2 py-2">
              <input 
                type="checkbox"
                id="isDefaultCheckbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="size-4 rounded accent-indigo-650 focus:ring-indigo-500 border-slate-300"
              />
              <label htmlFor="isDefaultCheckbox" className="text-xs font-semibold text-slate-700 dark:text-slate-350 cursor-pointer">
                Set as domain default threshold profile
              </label>
            </div>
          </div>

          <hr className="border-slate-100 dark:border-slate-800" />

          {/* Threshold Configurations */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-indigo-650 dark:text-indigo-400">Rules Thresholds Matrix</h3>
            
            <div className="bg-[#F8F9FC] dark:bg-slate-800/20 rounded-xl p-4 border border-slate-100 dark:border-slate-800 space-y-4">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">1. Answer Level Thresholds</h4>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Min Intent (IC)</label>
                  <input 
                    type="number" step="0.05" min="0" max="1"
                    value={answerMinIntentConfidence}
                    onChange={(e) => setAnswerMinIntentConfidence(Number(e.target.value))}
                    className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Max Ambiguity</label>
                  <input 
                    type="number" step="0.05" min="0" max="1"
                    value={answerMaxAmbiguityScore}
                    onChange={(e) => setAnswerMaxAmbiguityScore(Number(e.target.value))}
                    className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Min Answerability</label>
                  <input 
                    type="number" step="0.05" min="0" max="1"
                    value={answerMinAnswerabilityScore}
                    onChange={(e) => setAnswerMinAnswerabilityScore(Number(e.target.value))}
                    className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div className="bg-[#F8F9FC] dark:bg-slate-800/20 rounded-xl p-4 border border-slate-100 dark:border-slate-800 space-y-4">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">2. Answer-With-Caution Level</h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Min Intent</label>
                  <input 
                    type="number" step="0.05" min="0" max="1"
                    value={cautionMinIntentConfidence}
                    onChange={(e) => setCautionMinIntentConfidence(Number(e.target.value))}
                    className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Max Intent</label>
                  <input 
                    type="number" step="0.05" min="0" max="1"
                    value={cautionMaxIntentConfidence}
                    onChange={(e) => setCautionMaxIntentConfidence(Number(e.target.value))}
                    className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div className="bg-[#F8F9FC] dark:bg-slate-800/20 rounded-xl p-4 border border-slate-100 dark:border-slate-800 space-y-4">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">3. Clarification Rules</h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Max Intent</label>
                  <input 
                    type="number" step="0.05" min="0" max="1"
                    value={clarifyMaxIntentConfidence}
                    onChange={(e) => setClarifyMaxIntentConfidence(Number(e.target.value))}
                    className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Min Ambiguity</label>
                  <input 
                    type="number" step="0.05" min="0" max="1"
                    value={clarifyMinAmbiguityScore}
                    onChange={(e) => setClarifyMinAmbiguityScore(Number(e.target.value))}
                    className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div className="bg-[#F8F9FC] dark:bg-slate-800/20 rounded-xl p-4 border border-slate-100 dark:border-slate-800 space-y-4">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">4. HITL Escalation Rules</h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Min Risk Level</label>
                  <select 
                    value={hitlMinRiskLevel}
                    onChange={(e) => setHitlMinRiskLevel(Number(e.target.value))}
                    className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {riskLevels.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Max Intent</label>
                  <input 
                    type="number" step="0.05" min="0" max="1"
                    value={hitlMaxIntentConfidence}
                    onChange={(e) => setHitlMaxIntentConfidence(Number(e.target.value))}
                    className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {!isCreate && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-[10px] font-black uppercase tracking-widest text-rose-500 mb-1">Change Reason (Required to Update)</label>
              <input 
                type="text"
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                placeholder="Reason for changing thresholds..."
                className="w-full p-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-rose-500 transition-all shadow-sm"
              />
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div>
            {!isCreate && !profile.isActive && !profile.isArchived && (
              <button 
                disabled={archiving || activating}
                onClick={handleArchive}
                className="px-4 py-2 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 hover:border-red-300 transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-xs leading-none">delete</span>
                Delete / Archive
              </button>
            )}
          </div>
          
          <div className="flex gap-2">
            {!isCreate && !profile.isActive && (
              <button 
                disabled={activating || archiving || saving}
                onClick={handleActivate}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
              >
                {activating ? 'Activating...' : 'Activate Profile'}
              </button>
            )}
            <button 
              disabled={saving || activating || archiving || (validationResult && !validationResult.isValid)}
              onClick={handleSave}
              className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-750 rounded-lg transition-colors shadow-md disabled:opacity-50 flex items-center gap-1.5"
            >
              {saving ? <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <span className="material-symbols-outlined text-[16px]">save</span>}
              {isCreate ? 'Create Profile' : 'Save Changes'}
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
  const [govExpiring, setGovExpiring] = useState<DocumentGovernanceDto[]>([]);
  const [govTab, setGovTab] = useState<'pending' | 'expiring'>('pending');
  const [selectedDoc, setSelectedDoc] = useState<DocumentGovernanceDto | null>(null);
  const [showGovSubmitDrawer, setShowGovSubmitDrawer] = useState(false);
  const [preselectedFileId, setPreselectedFileId] = useState('');
  const [preselectedFileName, setPreselectedFileName] = useState('');

  const [pipeline, setPipeline] = useState<JsonRecord | null>(null);
  const [thresholds, setThresholds] = useState<ThresholdProfileDto[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<Partial<ThresholdProfileDto> | null>(null);
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const [reloadingCache, setReloadingCache] = useState(false);

  const [probes, setProbes] = useState<IntegrationProbeResult[]>([]);
  const [probeMeta, setProbeMeta] = useState<{ baseUrl: string; passed: number; failed: number } | null>(null);

  // Timezone-aware local today string
  const localToday = React.useMemo(() => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().split('T')[0];
  }, []);

  const getPresetDates = useCallback((p: string) => {
    const now = new Date();
    const fmt = (d: Date) => {
      const offset = d.getTimezoneOffset() * 60000;
      return new Date(d.getTime() - offset).toISOString().split("T")[0];
    };
    
    if (p === '24h') {
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      return { from: fmt(yesterday), to: fmt(now) };
    }
    if (p === '7d') {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { from: fmt(sevenDaysAgo), to: fmt(now) };
    }
    if (p === '30d') {
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { from: fmt(thirtyDaysAgo), to: fmt(now) };
    }
    // Default to first of month
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: fmt(firstOfMonth), to: fmt(now) };
  }, []);

  const toLocalISO = useCallback((dateStr: string, isEnd: boolean) => {
    if (!dateStr) return dateStr;
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return dateStr;

    if (isEnd) {
      d.setHours(23, 59, 59, 999);
    } else {
      d.setHours(0, 0, 0, 0);
    }

    const offset = d.getTimezoneOffset();
    const sign = offset > 0 ? '-' : '+';
    const absOffset = Math.abs(offset);
    const hours = String(Math.floor(absOffset / 60)).padStart(2, '0');
    const minutes = String(absOffset % 60).padStart(2, '0');
    
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${hours}:${minutes}`;
  }, []);

  const [datePreset, setDatePreset] = useState<string>('30d');
  const [analyticsFrom, setAnalyticsFrom] = useState<string>(() => getPresetDates('30d').from);
  const [analyticsTo, setAnalyticsTo] = useState<string>(() => getPresetDates('30d').to);

  const handlePresetChange = (newPreset: string) => {
    setDatePreset(newPreset);
    if (newPreset !== 'custom') {
      const dates = getPresetDates(newPreset);
      setAnalyticsFrom(dates.from);
      setAnalyticsTo(dates.to);
    }
  };

  const handleDateChange = (type: 'from' | 'to', val: string) => {
    setDatePreset('custom');
    if (type === 'from') {
      setAnalyticsFrom(val);
      if (val && analyticsTo && val > analyticsTo) {
        setAnalyticsTo(val);
      }
    } else {
      setAnalyticsTo(val);
    }
  };

  const loadTab = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'hitl') {
        setHitl(await getPendingHitlReviews(1, 25));
      } else if (tab === 'governance') {
        const [summary, pending, expiring] = await Promise.all([
          getGovernanceSummary(),
          getGovernancePending(1, 20),
          getGovernanceExpiringSoon(30)
        ]);
        setGovSummary(summary);
        setGovPending(pending);
        setGovExpiring(expiring);
      } else if (tab === 'analytics') {
        const params = {
          from: toLocalISO(analyticsFrom, false),
          to: toLocalISO(analyticsTo, true)
        };
        const [pipe, profs] = await Promise.all([getAnalyticsPipelineSummary(params), getThresholdProfiles()]);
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
  }, [tab, analyticsFrom, analyticsTo, toLocalISO]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const handleReloadCache = async () => {
    setReloadingCache(true);
    try {
      const res = await reloadThresholdCache();
      alert(res.message || 'Threshold cache reloaded successfully.');
      loadTab();
    } catch (e: any) {
      alert(`Error reloading cache: ${e.message}`);
    } finally {
      setReloadingCache(false);
    }
  };

  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'hitl', label: 'HITL Review Center', icon: 'manage_accounts' },
    { id: 'governance', label: 'Governance & Policies', icon: 'gavel' },
    { id: 'analytics', label: 'AI Pipeline Thresholds', icon: 'tune' },
    { id: 'connectivity', label: 'API Connectivity Probe', icon: 'api' },
  ];

  const domains = [
    { value: 0, label: 'Global' },
    { value: 1, label: 'HR' },
    { value: 2, label: 'Legal' },
    { value: 3, label: 'IT' },
    { value: 4, label: 'Finance' },
    { value: 5, label: 'Operations' }
  ];

  const getUserDisplayName = (): string => {
    const email = getUserEmail();
    if (!email) return 'Admin';
    if (email.includes('@')) {
      const namePart = email.split('@')[0];
      return namePart
        .split('.')
        .map(p => p.charAt(0).toUpperCase() + p.slice(1))
        .join(' ');
    }
    return email;
  };

  const getDomainLabel = (val?: number | string): string => {
    const num = Number(val ?? 0);
    return domains.find(d => d.value === num)?.label || String(val ?? 'Global');
  };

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
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-850 shadow-sm">
            <div className="size-5 rounded-full bg-indigo-600 dark:bg-indigo-550 text-white flex items-center justify-center text-[10px] font-extrabold shadow-sm">
              {getUserDisplayName().split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
            </div>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {getUserDisplayName()}
            </span>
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

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col justify-between">
              <div>
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex justify-between items-center">
                  <div className="flex gap-4">
                    <button 
                      onClick={() => setGovTab('pending')}
                      className={`font-bold text-sm border-b-2 pb-1.5 transition-all ${govTab === 'pending' ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                      Pending Approval ({(Array.isArray(govPending) ? govPending : []).length})
                    </button>
                    <button 
                      onClick={() => setGovTab('expiring')}
                      className={`font-bold text-sm border-b-2 pb-1.5 transition-all ${govTab === 'expiring' ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                      Expiring Soon ({(Array.isArray(govExpiring) ? govExpiring : []).length})
                    </button>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setPreselectedFileId('');
                        setPreselectedFileName('');
                        setShowGovSubmitDrawer(true);
                      }}
                      className="text-[10px] font-black uppercase tracking-wider text-white bg-indigo-650 hover:bg-indigo-700 px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-sm transition-colors"
                    >
                      <span className="material-symbols-outlined text-xs leading-none">add</span>
                      Add Document Policy
                    </button>
                  </div>
                </div>

                {govTab === 'pending' ? (
                  (!Array.isArray(govPending) || govPending.length === 0) ? (
                    <div className="p-12 text-center flex flex-col items-center gap-3 text-slate-500">
                      <span className="material-symbols-outlined text-3xl opacity-50">gavel</span>
                      <p className="text-sm font-semibold">No pending governance documents.</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {govPending.map((d) => (
                        <li key={d.id} className="px-5 py-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="material-symbols-outlined text-slate-400 shrink-0">description</span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{d.fileName}</p>
                              <p className="text-[10px] text-slate-450 uppercase tracking-widest mt-0.5">{d.domain || 'GLOBAL'}</p>
                            </div>
                          </div>
                          <button 
                            onClick={() => setSelectedDoc(d)}
                            className="text-[11px] font-bold uppercase tracking-wider text-indigo-650 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-md hover:bg-indigo-100 transition-colors"
                          >
                            Review
                          </button>
                        </li>
                      ))}
                    </ul>
                  )
                ) : (
                  (!Array.isArray(govExpiring) || govExpiring.length === 0) ? (
                    <div className="p-12 text-center flex flex-col items-center gap-3 text-slate-500">
                      <span className="material-symbols-outlined text-3xl opacity-50">warning</span>
                      <p className="text-sm font-semibold">No expiring documents found.</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {govExpiring.map((d) => (
                        <li key={d.id} className="px-5 py-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="material-symbols-outlined text-slate-400 shrink-0">description</span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{d.fileName}</p>
                              <p className="text-[10px] text-slate-450 uppercase tracking-widest mt-0.5">Expires: {d.expiresAt ? new Date(d.expiresAt).toLocaleDateString() : 'Never'}</p>
                            </div>
                          </div>
                          <button 
                            onClick={() => setSelectedDoc(d)}
                            className="text-[11px] font-bold uppercase tracking-wider text-rose-650 bg-rose-50 dark:bg-rose-900/30 px-3 py-1.5 rounded-md hover:bg-rose-100 transition-colors"
                          >
                            Revoke / Edit
                          </button>
                        </li>
                      ))}
                    </ul>
                  )
                )}
              </div>
            </div>

            {/* Policy Lookup & Manage Panel */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col gap-4">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-indigo-500 text-[18px]">find_in_page</span>
                  Lookup & Manage Policy
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">Select any knowledge base file to retrieve and edit its policy record dynamically.</p>
              </div>
              <PolicyLookupSection 
                onEditDoc={(doc) => setSelectedDoc(doc)}
                onSubmitNewDoc={(fileId, fileName) => {
                  setPreselectedFileId(fileId);
                  setPreselectedFileName(fileName);
                  setShowGovSubmitDrawer(true);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── Analytics/Thresholds Tab ── */}
      {tab === 'analytics' && loading && (
        <div className="p-16 flex flex-col items-center justify-center text-slate-500 gap-4">
          <div className="size-8 border-[3px] border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
          <p className="text-sm font-semibold">Loading pipeline telemetry data...</p>
        </div>
      )}

      {tab === 'analytics' && !loading && (
        <div className="space-y-6 animate-in fade-in">
          {/* Date Range Selector Header/Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/60 dark:border-slate-800">
            <div>
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 font-semibold">Select Analytics Window</h4>
              <p className="text-xs text-slate-500 mt-0.5">Filter the Pipeline Summary Matrix by execution date</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              {/* Preset Selector */}
              <div className="relative">
                <select
                  value={datePreset}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="appearance-none pl-3 pr-8 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-350 bg-white dark:bg-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all cursor-pointer"
                >
                  <option value="24h">Last 24 Hours</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="custom">Custom Range</option>
                </select>
                <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-base">expand_more</span>
              </div>

              {/* Custom Calendar Inputs */}
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={analyticsFrom}
                  max={localToday}
                  onChange={(e) => handleDateChange('from', e.target.value)}
                  className="text-xs font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                />
                <span className="text-slate-400 font-bold text-xs">→</span>
                <input
                  type="date"
                  value={analyticsTo}
                  min={analyticsFrom}
                  max={localToday}
                  onChange={(e) => handleDateChange('to', e.target.value)}
                  className="text-xs font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-indigo-500 text-[18px]">analytics</span>
                Pipeline Summary Matrix
              </h3>
            </div>
            
            {/* Visual KPI matrix instead of raw JSON */}
            <div className="p-6 grid grid-cols-2 md:grid-cols-3 gap-4 bg-[#F8F9FC] dark:bg-slate-950/20 flex-1">
              {[
                { label: 'Total Queries', value: pipeline?.totalQueries ?? 0, icon: 'question_answer', color: 'text-blue-500' },
                { label: 'Successful Queries', value: pipeline?.successfulQueries ?? 0, icon: 'check_circle', color: 'text-emerald-500' },
                { label: 'Failed Queries', value: pipeline?.errorQueries ?? 0, icon: 'error', color: 'text-rose-500' },
                { label: 'Error Rate', value: `${((pipeline?.errorRate as number ?? 0) * 100).toFixed(2)}%`, icon: 'bar_chart', color: 'text-red-500' },
                { label: 'Avg Latency', value: `${(pipeline?.avgTotalLatencyMs as number ?? 0).toFixed(0)} ms`, icon: 'speed', color: 'text-indigo-500' },
                { label: 'P95 Latency', value: `${(pipeline?.p95TotalLatencyMs as number ?? 0).toFixed(0)} ms`, icon: 'timer', color: 'text-purple-500' },
                { label: 'Avg Confidence', value: `${((pipeline?.avgConfidenceScore as number ?? 0) * 100).toFixed(1)}%`, icon: 'reviews', color: 'text-teal-500' },
                { label: 'Total LLM Tokens', value: (pipeline?.totalLLMTokens as number ?? 0).toLocaleString(), icon: 'toll', color: 'text-amber-500' },
                { label: 'HITL Escalations', value: pipeline?.hitlEscalations ?? 0, icon: 'escalator', color: 'text-orange-500' },
              ].map(card => (
                <div key={card.label} className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200/60 dark:border-slate-800 flex items-center gap-3 shadow-sm hover:shadow-md transition-shadow">
                  <span className={`material-symbols-outlined ${card.color} text-2xl`}>{card.icon}</span>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-450">{card.label}</p>
                    <p className="text-base font-bold text-slate-800 dark:text-slate-200 mt-0.5">{card.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-500 text-[18px]">tune</span>
                Threshold Profiles
              </h3>
              <div className="flex gap-2">
                <button 
                  onClick={handleReloadCache}
                  disabled={reloadingCache}
                  className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 bg-white border border-slate-200 dark:border-slate-750 px-2.5 py-1.5 rounded-lg flex items-center gap-1 hover:bg-slate-50 transition-colors disabled:opacity-50"
                  title="Force reload threshold engine cache"
                >
                  <span className="material-symbols-outlined text-xs leading-none">restart_alt</span>
                  Reload Cache
                </button>
                <button 
                  onClick={() => { setSelectedProfile(null); setShowProfileDrawer(true); }}
                  className="text-[10px] font-black uppercase tracking-wider text-white bg-indigo-650 hover:bg-indigo-700 px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-sm transition-colors"
                >
                  <span className="material-symbols-outlined text-xs leading-none">add</span>
                  Create Profile
                </button>
              </div>
            </div>
            
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 p-2 max-h-[440px] overflow-y-auto custom-scrollbar flex-1 bg-white dark:bg-slate-900">
              {(!Array.isArray(thresholds) || thresholds.length === 0) ? (
                <div className="p-8 text-center text-slate-500 text-sm">No profiles found.</div>
              ) : thresholds.map((p, i) => (
                <li 
                  key={p.id ?? i} 
                  onClick={() => { setSelectedProfile(p); setShowProfileDrawer(true); }}
                  className="p-3 hover:bg-slate-50 dark:hover:bg-slate-850/60 rounded-lg flex items-center justify-between transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="size-8 rounded-md bg-slate-50 dark:bg-slate-800/80 flex items-center justify-center text-slate-500 font-bold text-xs border border-slate-200 dark:border-slate-700">
                      v{p.version ?? '?'}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        {p.profileName || getDomainLabel(p.domain)}
                        {p.isActive && (
                          <span className="text-[9px] font-black uppercase tracking-wider text-emerald-650 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded border border-emerald-100">
                            Active
                          </span>
                        )}
                        {p.isArchived && (
                          <span className="text-[9px] font-black uppercase tracking-wider text-slate-450 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded">
                            Archived
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{p.description || `Baseline thresholds for ${getDomainLabel(p.domain)} domain`}</p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-slate-300 group-hover:text-indigo-500 transition-colors text-[18px]">chevron_right</span>
                </li>
              ))}
            </ul>
          </div>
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

      {selectedDoc && (
        <GovReviewDrawer document={selectedDoc} onClose={() => setSelectedDoc(null)} onRefresh={loadTab} />
      )}

      {showProfileDrawer && (
        <ThresholdProfileDrawer profile={selectedProfile} onClose={() => setShowProfileDrawer(false)} onRefresh={loadTab} />
      )}

      {showGovSubmitDrawer && (
        <GovSubmitDrawer 
          onClose={() => setShowGovSubmitDrawer(false)} 
          onRefresh={loadTab} 
          preselectedFileId={preselectedFileId} 
          preselectedFileName={preselectedFileName} 
        />
      )}

    </div>
  );
}

export default OperationsPage;
