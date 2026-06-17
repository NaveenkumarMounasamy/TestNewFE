import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthProfile } from '../hooks/useAuthProfile';
import { getUserEmail } from '../services/auth';
import { isAdminEmail } from '../constants/auth';
import { sendMessage as apiSendMessage, getChatHistory, getSessions, submitFeedback, deleteSession } from '../services/chatApi';
import { downloadFile, getStorageUsage, type StorageUsageResponse } from '../services/filesApi';
import {
  historyItemToMessage,
  sessionItemToDisplay,
  formatMessageTime,
  describeRulesDecision,
  formatConfidencePercent,
  isMandatoryHitlConfidence,
  type SessionDisplay,
  formatBytes,
} from '../services/chatHelpers';
import { ApiError } from '../services/apiClient';
import { Message, MessageReference } from '../types';
import type { SendMessageResponse } from '../types/api';
import type { ChatPipelineMeta } from '../types';
import { GENERAL_PROMPTS, GENERAL_PROMPT_RESPONSES } from '../constants';
import { toast } from '../services/toast';

function buildPipelineFromResponse(res: SendMessageResponse): ChatPipelineMeta | undefined {
  const hitlActive = Boolean(res.isHitlPending || res.hitlTriggered || res.decisionType === 3);
  if (
    res.decisionType == null &&
    !hitlActive &&
    !(res.clarificationOptions?.length ?? 0) &&
    !(res.decisionExplanation ?? '').trim() &&
    res.overallConfidence == null
  ) {
    return undefined;
  }
  return {
    decisionType: res.decisionType ?? undefined,
    confidenceLevel: res.confidenceLevel,
    clarificationOptions: res.clarificationOptions,
    decisionExplanation: res.decisionExplanation,
    isHitlPending: hitlActive,
    hitlTriggered: hitlActive,
    hitlReviewId: res.hitlReviewId,
    escalationReason: res.escalationReason,
    intentConfidence: res.intentConfidence,
    ambiguityScore: res.ambiguityScore,
    overallConfidence: res.overallConfidence,
    originalQuery: res.originalQuery,
  };
}

function ChatPage(): React.ReactElement {
  const navigate = useNavigate();
  const { isAdmin: isSsoAdmin } = useAuthProfile();
  const email = getUserEmail();
  const isAdmin = isSsoAdmin || isAdminEmail(email);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionName, setSessionName] = useState<string>('New Session');

  const NEW_SESSION_ID = 'new-session';
  const activeSessionKey = sessionId || NEW_SESSION_ID;
  const [messagesBySession, setMessagesBySession] = useState<Record<string, Message[]>>({});
  const [typingBySession, setTypingBySession] = useState<Record<string, boolean>>({});

  const messages = messagesBySession[activeSessionKey] || [];
  const isTyping = typingBySession[activeSessionKey] || false;
  const chatStarted = messages.length > 0;

  const setMessages = useCallback((updater: Message[] | ((prev: Message[]) => Message[]), targetSessionId?: string | null) => {
    const key = targetSessionId || NEW_SESSION_ID;
    setMessagesBySession((prev) => {
      const prevMsgs = prev[key] || [];
      const nextMsgs = typeof updater === 'function' ? updater(prevMsgs) : updater;
      return { ...prev, [key]: nextMsgs };
    });
  }, []);

  const setIsTyping = useCallback((isTypingVal: boolean, targetSessionId?: string | null) => {
    const key = targetSessionId || NEW_SESSION_ID;
    setTypingBySession((prev) => ({ ...prev, [key]: isTypingVal }));
  }, []);
  const [sessions, setSessions] = useState<SessionDisplay[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState<Set<string>>(new Set());
  const [newSessionLoading, setNewSessionLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [deleteModalSession, setDeleteModalSession] = useState<SessionDisplay | null>(null);
  // Bug 51: Guard ref to discard late-arriving history from a previous session load
  const activeLoadId = useRef<string | null>(`init-${Date.now()}`);

  const [storageUsage, setStorageUsage] = useState<StorageUsageResponse | null>(null);

  const loadStorageUsage = useCallback(async () => {
    try {
      const usage = await getStorageUsage();
      setStorageUsage(usage);
    } catch (err) {
      console.error('Failed to load storage usage', err);
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      const newHeight = inputRef.current.scrollHeight;
      inputRef.current.style.height = `${Math.min(newHeight, 160)}px`;
      inputRef.current.style.overflowY = newHeight > 160 ? 'auto' : 'hidden';
    }
  };
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);

  const confirmDeleteSession = async () => {
    if (!deleteModalSession) return;
    setDeletingSessionId(deleteModalSession.id);
    try {
      await deleteSession(deleteModalSession.id);
      setSessions(prev => prev.filter(s => s.id !== deleteModalSession.id));
      if (sessionId === deleteModalSession.id) {
        setSessionId(null);
        setSessionName('New Session');
        setMessages([]);
      }
      toast.success('Session deleted successfully');
      setDeleteModalSession(null);
    } catch (err) {
      console.error('Failed to delete session', err);
      toast.error('Failed to delete session');
    } finally {
      setDeletingSessionId(null);
    }
  };

  const [isPopupOpen, setIsPopupOpen] = useState(false); // State for popup visibility
  const [feedbackReason, setFeedbackReason] = useState(''); // State for feedback reason
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null); // State for the selected message ID
  const [selectedPrompt, setSelectedPrompt] = useState<string | null>(null); // State for the selected prompt
  // Track which source-document references are being downloaded (key = `${msgId}:${refIdx}`)
  const [downloadingRef, setDownloadingRef] = useState<Set<string>>(new Set());

  const handlePromptClick = (prompt: string) => {
    setSelectedPrompt(prompt); // Set the selected prompt
    setInputValue(prompt); // Populate the input field with the prompt
  };

  const handlePromptRemove = () => {
    setSelectedPrompt(null); // Remove the selected prompt
    setInputValue(''); // Clear the input field
  };

  const handleThumbsDownClick = (messageId: string) => {
    setSelectedMessageId(messageId);
    setIsPopupOpen(true); // Open the popup
  };

  const handlePopupCancel = async () => {
    const msgId = selectedMessageId;
    setIsPopupOpen(false);
    setFeedbackReason('');
    setSelectedMessageId(null);
    if (!msgId) return;
    try {
      setFeedbackSubmitted((prev) => new Set(prev).add(msgId));
      await submitFeedback({ messageId: msgId, rating: 0, comment: null });
      toast.success('Feedback submitted successfully');
    } catch {
      toast.error('Failed to submit feedback');
    }
  };
  
  

  const handlePopupSubmit = async () => {
    if (!selectedMessageId) return;
    const msgId = selectedMessageId;
    const reason = feedbackReason;
    try {
      setFeedbackSubmitted((prev) => new Set(prev).add(msgId));
      await submitFeedback({ messageId: msgId, rating: 0, comment: reason });
      toast.success('Feedback submitted successfully');
    } catch {
      toast.error('Failed to submit feedback');
    } finally {
      setIsPopupOpen(false);
      setFeedbackReason('');
    }
  };

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const list = await getSessions(1, 10);
      setSessions(list.map(sessionItemToDisplay));
    } catch {
      setSessions([]);
      setSessionsError('Unable to load sessions');
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async (sid: string, loadId: string) => {
    try {
      const list = await getChatHistory(sid);
      // Bug 51: Discard results if user switched sessions before this completed
      if (activeLoadId.current !== loadId) return;
      const loaded = list.flatMap(historyItemToMessage);
      setMessages(loaded, sid);
    } catch {
      if (activeLoadId.current !== loadId) return;
      setMessages([], sid);
    }
  }, []);

  useEffect(() => {
    loadSessions();
    loadStorageUsage();
  }, [loadSessions, loadStorageUsage]);

  // Poll if any session has the default "New Chat" name (waiting for async title generation)
  useEffect(() => {
    const hasNewChat = sessions.some((s) => s.name === 'New Chat');
    if (!hasNewChat) return;

    const timer = setTimeout(() => {
      loadSessions();
    }, 3000);

    return () => clearTimeout(timer);
  }, [sessions, loadSessions]);

  // Sync the top header session name if the async background task updates it in the sidebar
  useEffect(() => {
    if (sessionId) {
      const activeSession = sessions.find((s) => s.id === sessionId);
      if (activeSession && activeSession.name && activeSession.name !== 'New Chat') {
        setSessionName(activeSession.name);
      }
    }
  }, [sessions, sessionId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleNewSession = async () => {
    if (newSessionLoading) return;
    setNewSessionLoading(true);
    // Bug 51: Cancel any in-flight history load
    activeLoadId.current = `new-${Date.now()}`;
    // Bug 58: Clear draft input when switching to new session
    setInputValue('');
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.overflowY = 'hidden';
    }
    setSessionId(null);
    setSessionName('New Session');
    setMessages([], null);
    setIsTyping(false, null);
    setIsSidebarOpen(false);
    setNewSessionLoading(false);
  };

  const handleSelectSession = (s: SessionDisplay) => {
    // Bug 51: Stamp a new load ID — any in-flight loadHistory call with the old ID is ignored
    const loadId = `${s.id}-${Date.now()}`;
    activeLoadId.current = loadId;
    setSessionId(s.id);
    setSessionName(s.name);
    setMessages([], s.id);
    setIsTyping(false, s.id);
    // Bug 58: Clear draft input when switching sessions to prevent state leakage
    setInputValue('');
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.overflowY = 'hidden';
    }
    loadHistory(s.id, loadId);
    setIsSidebarOpen(false);
  };

  const handleSend = async (override?: { message: string; originalQuery?: string }) => {
    const text = (override?.message ?? inputValue).trim();
    if (!text) return;
  
    const userMessage: Message = {
      id: `msg-${Date.now()}-user`,
      role: 'user',
      content: text,
      timestamp: formatMessageTime(new Date().toISOString()),
    };
  
    // Record current sessionId closure for accurate background updates
    const requestSessionId = sessionId;
  
    setMessages((prev) => [...prev, userMessage], requestSessionId);
    if (!override) {
      // Only clear the input box when the user typed manually.
      // Clarification clicks don't use the input box at all.
      setInputValue('');
      if (inputRef.current) {
        inputRef.current.style.height = 'auto';
        inputRef.current.style.overflowY = 'hidden';
      }
    }
    setIsTyping(true, requestSessionId);
  
    // ✅ STEP 1: Check if message exists in local constants
    const normalizedText = text
    .toLowerCase()
    .replace(/[^\w\s]/gi, '')
    .trim();
  
  const localResponse = GENERAL_PROMPT_RESPONSES[normalizedText];

    if (localResponse) {
      // ✅ Return local response instead of hitting API
      const aiMessage: Message = {
        id: `local-${Date.now()}`,
        role: 'ai',
        content: localResponse,
        timestamp: formatMessageTime(new Date().toISOString()),
      };
  
      setMessages((prev) => [...prev, aiMessage], requestSessionId);
      setIsTyping(false, requestSessionId);
      setSelectedPrompt(null);

      return; 
    }
  
    let activeSessionId = sessionId;
    const currentLoadId = activeLoadId.current;
    let resolvedSessionId: string | null = null;

  try {
    const res: SendMessageResponse = await apiSendMessage({
      sessionId: requestSessionId,
      message: text.slice(0, 4000),
      streamResponse: true,
      // Pass the original query when this send was triggered by a clarification click,
      // so the backend pipeline can compose an enriched query with full prior-turn context.
      originalQuery: override?.originalQuery ?? null,
    });
  
    // We intentionally removed the activeLoadId guard for updating the local store
    // because background queries should save their state in messagesBySession.
    // If it's a new session, we need to handle the ID transition.
    resolvedSessionId = res.sessionId;
    
    // If it was a new session, migrate state to the new session ID
    if (!requestSessionId && resolvedSessionId) {
       setMessagesBySession(prev => {
         const msgs = prev[NEW_SESSION_ID] || [];
         const { [NEW_SESSION_ID]: _, ...rest } = prev;
         return { ...rest, [resolvedSessionId]: msgs };
       });
       setTypingBySession(prev => {
         const { [NEW_SESSION_ID]: _, ...rest } = prev;
         return { ...rest, [resolvedSessionId]: true };
       });
       // Only update active UI session if user hasn't switched away
       if (activeLoadId.current === currentLoadId) {
         setSessionId(resolvedSessionId);
       }
    }

  if (res.sessionName && activeLoadId.current === currentLoadId) {
    setSessionName(res.sessionName);
  }

  const aiMessage: Message = {
    id: res.messageId,
    role: 'ai',
    content: res.response,
    timestamp: formatMessageTime(res.timestamp),
    references: res.references?.map((r) => ({
      fileId: r.documentId ?? null,
      fileName: r.fileName,
      excerpt: r.excerpt,
      downloadUrl: r.downloadUrl,
      relevanceScore: r.relevanceScore ?? null,
    })),
    pipeline: buildPipelineFromResponse(res),
  };

  setMessages((prev) => [...prev, aiMessage], resolvedSessionId || requestSessionId);
  loadSessions();
    } catch (e) {
      const fallback =
        e instanceof ApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'Error processing request. Check connection.';
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-err`,
          role: 'ai',
          content: fallback,
          timestamp: 'Error',
        },
      ], requestSessionId);
    } finally {
      setIsTyping(false, requestSessionId);
      if (resolvedSessionId && resolvedSessionId !== requestSessionId) {
        setIsTyping(false, resolvedSessionId);
      }
      if (activeLoadId.current === currentLoadId) {
        setSelectedPrompt(null);
      }
    }
  };

  /**
   * Authenticated source-document download handler (BUG #13)
   *
   * Priority:
   *  1. Authenticated blob-fetch via /api/Files/{id}/download (preferred — forces download dialog)
   *  2. Blob-fetch from SAS URL directly (fallback when fileId unavailable)
   *  3. Show error toast if neither is available
   *
   * Root-cause: window.open() and cross-origin a.download both cause PDFs and
   * browser-renderable files to open in a new tab on Chrome/Edge instead of downloading.
   * The fix uses the blob-fetch strategy in downloadFile() which rewraps the file as
   * application/octet-stream and triggers the browser Save File dialog unconditionally.
   */
  const handleSourceDownload = useCallback(async (
    refKey: string,
    fileName: string,
    downloadUrl: string | null | undefined,
    fileId: string | null | undefined,
  ) => {
    if (downloadingRef.has(refKey)) return; // prevent double-click
    setDownloadingRef(prev => new Set(prev).add(refKey));

    try {
      // Strategy 1 — authenticated blob-fetch via /api/Files/{id}/download.
      // This is the preferred path because the backend validates session, returns the
      // correct fileName, and the downloadFile() utility forces a save dialog.
      if (fileId) {
        await downloadFile(fileId, fileName);
        return;
      }

      // Strategy 2 — blob-fetch directly from the SAS URL (no fileId available).
      // Still uses blob rewrap so cross-origin a.download restriction is bypassed.
      if (downloadUrl && downloadUrl.startsWith('http')) {
        let blob: Blob;
        try {
          const res = await fetch(downloadUrl, { method: 'GET', mode: 'cors' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const raw = await res.blob();
          blob = new Blob([raw], { type: 'application/octet-stream' });
        } catch {
          // Final fallback: open in tab if blob fetch fails (e.g., CORS restriction)
          window.open(downloadUrl, '_blank', 'noopener,noreferrer');
          return;
        }
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = fileName;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(objectUrl);
          document.body.removeChild(a);
        }, 250);
        return;
      }

      // Strategy 3 — no URL or ID available
      toast.info('Source document is not available for download.');
    } catch {
      toast.error('Download failed. Please check your session and try again.');
    } finally {
      setDownloadingRef(prev => {
        const next = new Set(prev);
        next.delete(refKey);
        return next;
      });
    }
  }, [downloadingRef]);

  const handleFeedback = async (messageId: string, rating: 0 | 1) => {
    if (feedbackSubmitted.has(messageId)) return;
    try {
      setFeedbackSubmitted((prev) => new Set(prev).add(messageId));
      await submitFeedback({ messageId, rating, comment: null });
      toast.success('Feedback submitted successfully');
    } catch {
      toast.error('Failed to submit feedback');
    }
  };

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden bg-[#F6F6F8] dark:bg-background-dark">
      <aside className={`fixed inset-y-0 left-0 z-40 w-72 border-r border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col p-4 transition-transform duration-300 transform md:relative md:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <button
          type="button"
          className="w-full bg-[#240A6B] hover:bg-primary/90 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition-all mb-8 shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
          aria-label="New session"
          onClick={handleNewSession}
          disabled={newSessionLoading}
        >
          {newSessionLoading ? (
            <>
              <span className="material-symbols-outlined text-lg animate-spin">progress_activity</span>
              Creating...
            </>
          ) : (
            <>
              <span className="material-symbols-outlined text-lg">add</span>
              New Session
            </>
          )}
        </button>
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 ml-1">Recent Sessions</h3>
          {sessionsLoading ? (
            <p className="text-xs text-slate-500">Loading...</p>
          ) : sessionsError ? (
            <p className="text-xs text-amber-600 dark:text-amber-400">{sessionsError}</p>
          ) : (
            <div className="space-y-1">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className={`group relative w-full text-left p-3 rounded-lg transition-all flex items-center justify-between cursor-pointer ${sessionId === s.id ? 'bg-[#F2EFFB] border border-slate-100' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
                  onClick={() => handleSelectSession(s)}
                >
                  <div className="flex-1 min-w-0 pr-2">
                    <p title={s.name} className={`text-sm font-bold truncate ${sessionId === s.id ? 'text-[#240A6B]' : 'text-slate-700 dark:text-slate-300'}`}>{s.name}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">{s.lastActive} • {s.messageCount} prompts</p>
                  </div>
                  <button
                    type="button"
                    title="Delete Session"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteModalSession(s);
                    }}
                    disabled={deletingSessionId === s.id}
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all disabled:opacity-50 shrink-0"
                    aria-label="Delete Session"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="pt-5 border-t border-slate-100 dark:border-slate-800 mt-4 px-1">
          <div className="bg-[#F8F7FD] dark:bg-purple-950/15 border border-[#EBE8F6] dark:border-purple-900/30 rounded-2xl p-4 transition-all duration-300 hover:shadow-md hover:shadow-purple-500/5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-[#240A6B] dark:text-purple-400 font-medium">database</span>
                <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Storage</span>
              </div>
              {isAdmin && (
                <span className="bg-[#EBE8F6] dark:bg-purple-900/40 text-[#240A6B] dark:text-purple-300 text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wider">
                  Admin
                </span>
              )}
            </div>

            {storageUsage ? (
              <div className="space-y-3">
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                      {formatBytes(storageUsage.totalBytesUsed).split(' ')[0]}
                    </span>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      {formatBytes(storageUsage.totalBytesUsed).split(' ')[1] || 'Bytes'} Used
                    </span>
                  </div>
                  {!isAdmin && (
                    <p className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-0.5">
                      Active Enterprise Files
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <div className="space-y-2.5 pt-0.5">
                    <div className="w-full bg-slate-200/50 dark:bg-purple-950/40 rounded-full h-2 overflow-hidden border border-slate-100 dark:border-purple-950/20">
                      <div
                        className="bg-gradient-to-r from-[#240A6B] to-[#4922B4] dark:from-purple-600 dark:to-indigo-500 h-full rounded-full transition-all duration-500 shadow-[0_1px_3px_rgba(0,0,0,0.1)]"
                        style={{
                          width: `${Math.min(
                            Math.max((storageUsage.totalBytesUsed / storageUsage.storageLimitBytes) * 100, 0),
                            100
                          )}%`,
                        }}
                      />
                    </div>
                    
                    <div className="flex justify-between items-center text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                      <span>{Math.round((storageUsage.totalBytesUsed / storageUsage.storageLimitBytes) * 100)}% Capacity</span>
                      <span>Max {formatBytes(storageUsage.storageLimitBytes)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('/documents')}
                      className="w-full group mt-1 bg-white hover:bg-[#240A6B] dark:bg-slate-900 dark:hover:bg-purple-600 text-[#240A6B] hover:text-white dark:text-purple-400 dark:hover:text-white border border-[#E5E1F4] dark:border-purple-900/30 hover:border-transparent rounded-xl py-2 px-3 text-[10px] font-black transition-all duration-200 flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98]"
                    >
                      <span>Manage Storage</span>
                      <span className="material-symbols-outlined text-[12px] transition-transform duration-200 group-hover:translate-x-0.5">arrow_forward</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2 mt-1">
                <div className="h-5 bg-slate-200/40 dark:bg-purple-950/30 rounded-lg w-24 animate-pulse" />
                <div className="h-2.5 bg-slate-200/40 dark:bg-purple-950/30 rounded-full w-full animate-pulse" />
              </div>
            )}
          </div>
        </div>
      </aside>

      {isSidebarOpen && <div className="fixed inset-0 bg-black/20 z-30 md:hidden backdrop-blur-sm" onClick={() => setIsSidebarOpen(false)} aria-hidden />}

      <div className="flex-1 flex flex-col min-h-0 relative w-full min-w-0">
        <div className="h-auto sm:h-20 flex flex-col sm:flex-row items-start sm:items-center justify-between px-4 sm:px-8 py-4 sm:py-0 border-b border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-background-dark/50 backdrop-blur-sm sticky top-0 z-10 gap-3 sm:gap-0">
          <div className="flex items-center gap-3">
            <button type="button" className="md:hidden p-1.5 rounded-lg bg-slate-100 text-slate-600" onClick={() => setIsSidebarOpen(true)} aria-label="Open sidebar">
              <span className="material-symbols-outlined text-[20px]">side_navigation</span>
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate max-w-[200px] sm:max-w-none">{sessionName}</h1>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400">{messages.filter(m => m.role === 'user').length} prompts</p>
            </div>
          </div>

        </div>

        <div ref={scrollRef} className={`flex-1 min-h-0 px-4 sm:px-8 py-6 sm:py-10 custom-scrollbar ${(messages.length > 0 || isTyping) ? 'overflow-y-auto' : 'overflow-hidden flex flex-col justify-center'}`}>
          <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6 w-full h-full flex flex-col">
            {messages.length === 0 && !isTyping && (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <p className="text-slate-500 dark:text-slate-400 font-medium">
                  {sessions.length === 0 ? 'No sessions yet.' : 'Start a new chat.'}
                </p>
                <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">Ask AthenIQ anything to get started.</p>
              </div>
            )}
            {messages.map((msg, idx) => (
              <div key={msg.id ?? idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} gap-1`}>
                <div className={`flex items-center gap-2 text-[10px] sm:text-xs font-bold text-slate-400 ${msg.role === 'user' ? 'mr-1' : 'ml-1'}`}>
                  {msg.role === 'ai' && (
                    <div className="size-5 sm:size-6 rounded bg-[#F2EFFB] flex items-center justify-center border border-slate-100">
                      <span className="material-symbols-outlined text-[#240A6B] text-[14px] sm:text-[16px]">smart_toy</span>
                    </div>
                  )}
                  <span>{msg.role === 'ai' ? 'AthenIQ' : 'You'}</span>
                  <span>•</span>
                  <span className="uppercase tracking-tighter">{msg.timestamp}</span>
                </div>
                <div className={`max-w-[95%] sm:max-w-[85%] rounded-2xl p-3 sm:p-4 ${msg.role === 'user' ? 'bg-[#240A6B] text-white rounded-tr-none shadow-lg' : 'bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-tl-none shadow-sm'}`}>
                  <div className="leading-[1.5] text-[13px] sm:text-[14px] whitespace-pre-wrap font-medium">
                    {/* BUG #27: Strip inline file citation patterns (e.g. "(Source: file.pdf)") from AI response */}
                    {(() => {
                      const raw = msg.role === 'ai'
                        ? msg.content
                            .replace(/\(Source:\s*[^)]+\.(?:pdf|docx?|xlsx?|pptx?|csv|txt|zip|jpe?g|png|html?)\s*[^)]*\)/gi, '')
                            .replace(/\[(?:Doc|Ref|Source):\s*[^\]]+\.(?:pdf|docx?|xlsx?|pptx?|csv|txt|zip|jpe?g|png|html?)\]/gi, '')
                            .replace(/  +/g, ' ')
                            .trim()
                        : msg.content;
                      return raw.split('\n').map((line, i) => (
                      <React.Fragment key={i}>
                        {line.startsWith('•') ? (
                          <div className="pl-2 mb-0.5">{line}</div>
                        ) : (
                          <p className={line.trim() === '' ? 'h-2' : 'mb-0.5'}>
                            {line.split('**').map((part, j) => (j % 2 === 1 ? <strong key={j} className="font-extrabold">{part}</strong> : part))}
                          </p>
                        )}
                      </React.Fragment>
                      ));
                    })()}
                  </div>
                  {msg.references && msg.references.length > 0 && (() => {
                    // Bug #25 & Bug #64: Lowered MIN_SCORE from 0.50 to 0.10 to allow multi-part questions 
                    // (which dilute relevance scores) to still show their respective sources. Deduplicate by fileName.
                    const MIN_SCORE = 0.10;
                    const uniqueRefs = Array.from(new Map<string, MessageReference>(msg.references.map(r => [r.fileName, r])).values());
                    const visibleRefs = uniqueRefs.filter(
                      ref => ref.relevanceScore == null || ref.relevanceScore >= MIN_SCORE
                    );
                    if (visibleRefs.length === 0) return null;
                    return (
                      <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-600">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1.5">Sources</p>
                        <div className="flex flex-wrap gap-1.5">
                          {visibleRefs.map((ref, i) => {
                          const refKey = `${msg.id}:${i}`;
                          const isDownloading = downloadingRef.has(refKey);
                          const hasLink = Boolean(ref.downloadUrl || ref.fileId);
                          return (
                            <button
                              key={i}
                              type="button"
                              disabled={isDownloading || !hasLink}
                              onClick={() => handleSourceDownload(
                                refKey,
                                ref.fileName,
                                ref.downloadUrl,
                                ref.fileId,
                              )}
                              title={ref.fileName}
                              aria-label={`Download source: ${ref.fileName}`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors ${
                                hasLink
                                  ? 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-[#F2EFFB] hover:border-[#240A6B] hover:text-[#240A6B] cursor-pointer'
                                  : 'border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60'
                              } disabled:opacity-50`}
                            >
                              <span className={`material-symbols-outlined text-[12px] ${isDownloading ? 'animate-spin' : ''}`}>
                                {isDownloading ? 'progress_activity' : hasLink ? 'download' : 'link_off'}
                              </span>
                              {ref.fileName}
                            </button>
                          );
                        })}
                        </div>
                      </div>
                    );
                  })()}
                  {msg.pipeline && msg.role === 'ai' && (
                    <div className="mt-2 space-y-3">
                      {(msg.pipeline.clarificationOptions?.length ?? 0) > 0 && !msg.pipeline.isHitlPending && (
                        <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-700/60">
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2.5 flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[14px]">lightbulb</span>
                            Suggested Questions
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {msg.pipeline.clarificationOptions!.map((opt, optIdx) => (
                              <button
                                key={optIdx}
                                type="button"
                                className="group relative text-left bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#240A6B] dark:hover:border-purple-500 rounded-xl px-3.5 py-2 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[#240A6B]/50 max-w-full overflow-hidden flex items-start gap-2"
                                onClick={() => handleSend({
                                  message: opt,
                                  originalQuery: msg.pipeline?.originalQuery ?? undefined,
                                })}
                                aria-label={`Suggested question: ${opt}`}
                              >
                                <span className="material-symbols-outlined text-[#240A6B] dark:text-purple-400 text-[16px] opacity-70 group-hover:opacity-100 transition-opacity mt-0.5 shrink-0">chat_bubble</span>
                                <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 group-hover:text-[#240A6B] dark:group-hover:text-purple-300 leading-snug break-words">
                                  {opt}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {msg.pipeline.isHitlPending && (
                        <button
                          type="button"
                          className="text-xs font-semibold text-amber-800 dark:text-amber-200 underline"
                          onClick={() => setInputValue(msg.pipeline?.originalQuery || '')}
                        >
                          Retry with a clearer question
                        </button>
                      )}
                    </div>
                  )}
                 {msg.role === 'ai' && msg.id && (
  <div className="mt-2 flex flex-wrap items-center gap-1.5">
    {feedbackSubmitted.has(msg.id) ? (
      <span className="text-xs text-slate-500">Thank you for your feedback</span>
    ) : (
      <>
        <span className="text-[10px] font-bold text-slate-400 uppercase">Was this helpful?</span>
        <button
          type="button"
          onClick={() => handleFeedback(msg.id!, 1)} // Thumbs Up
          className="text-xs font-semibold px-2 py-1 rounded border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
          aria-label="Thumbs up"
        >
          👍
        </button>
        <button
          type="button"
          onClick={() => handleThumbsDownClick(msg.id!)} // Thumbs Down
          className="text-xs font-semibold px-2 py-1 rounded border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
          aria-label="Thumbs down"
        >
          👎
        </button>
      </>
    )}
  </div>
)}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex flex-col items-start gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400 ml-1">
                  <div className="size-6 rounded bg-[#F2EFFB] flex items-center justify-center border border-slate-100 animate-pulse">
                    <span className="material-symbols-outlined text-[#240A6B] text-[16px]">smart_toy</span>
                  </div>
                  <span>AthenIQ</span>
                </div>
                <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-4 sm:p-6 rounded-2xl rounded-tl-none shadow-sm">
                  <div className="flex gap-2">
                    <span className="size-2 bg-slate-200 rounded-full animate-bounce" />
                    <span className="size-2 bg-slate-200 rounded-full animate-bounce delay-75" />
                    <span className="size-2 bg-slate-200 rounded-full animate-bounce delay-150" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        {(!chatStarted || messages.length === 0 ) && (
        <div className="px-4 sm:px-8 py-2 relative">
          <div className="flex flex-wrap gap-2 justify-center">
            {GENERAL_PROMPTS.map((prompt, index) => (
              <div key={index} className="relative">
                {selectedPrompt === prompt ? (
                  <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-2 rounded-lg shadow-md">
                    <span className="text-sm font-medium">{prompt}</span>
                    <button
                      type="button"
                      className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-400"
                      onClick={handlePromptRemove}
                      aria-label="Remove prompt"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition ${
                      selectedPrompt ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                    onClick={() => handlePromptClick(prompt)}
                    disabled={!!selectedPrompt} // Disable other prompts when one is selected
                  >
                    {prompt}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
        )}
        <div className="shrink-0 px-4 sm:px-8 pb-6 sm:pb-8 pt-3">
          <div className="max-w-4xl mx-auto bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden focus-within:ring-2 focus-within:ring-primary/10 transition-all">
            <div className="flex items-center px-3 sm:px-4 py-3 sm:py-4 gap-2 sm:gap-4">
              <textarea
                ref={inputRef}
                className="flex-1 bg-transparent border-none focus:ring-0 text-sm font-semibold placeholder:text-slate-400 resize-none py-1 custom-scrollbar min-h-[24px] disabled:opacity-50 disabled:cursor-not-allowed"
                placeholder={isTyping ? "AthenIQ is thinking..." : "Ask AthenIQ..."}
                rows={1}
                value={inputValue}
                onChange={handleInputChange}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                disabled={isTyping}
              />
              <button type="button" onClick={handleSend} disabled={!inputValue.trim() || isTyping} className="bg-[#240A6B] text-white size-9 sm:size-10 rounded-xl flex items-center justify-center hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-primary/20 shrink-0" aria-label="Send message">
                <span className="material-symbols-outlined text-[18px] sm:text-[20px]">send</span>
              </button>
            </div>
            <div className="hidden xs:flex px-5 py-2 border-t border-slate-50 dark:border-slate-700/50 items-center justify-between">
              <div className="flex items-center gap-2 overflow-hidden">
                <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest shrink-0">Model</span>
                <span className="bg-[#F2EFFB] text-[#240A6B] text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-wider border border-[#E9E4F5] truncate">GPT-4o Intelligence</span>
              </div>
              <span className="text-[9px] font-bold text-slate-300 hidden sm:inline">Press <strong className="text-slate-400">Enter</strong> to send</span>
            </div>
          </div>
          <p className="text-[8px] sm:text-[10px] font-bold text-slate-500 dark:text-slate-400 text-center mt-3 uppercase tracking-[0.15em] sm:tracking-[0.2em] px-4">Confidential Session • Protected by Corporate Policy</p>
        </div>
      </div>

{isPopupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-lg w-[90%] max-w-md">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Why did you dislike this response?</h2>
            <textarea
              className="w-full p-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
              rows={4}
              placeholder="Enter your reason here..."
              value={feedbackReason}
              onChange={(e) => setFeedbackReason(e.target.value)}
            />
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600"
                onClick={handlePopupCancel}
              >
                Cancel
              </button>
              <button
                type="button"
                className="px-4 py-2 bg-[#240A6B] text-white rounded-lg hover:bg-primary/90"
                onClick={handlePopupSubmit}
                disabled={!feedbackReason.trim()}
              >
                Submit
              </button>
            </div>
          </div>
        </div>
      )}
      {deleteModalSession && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 w-full max-w-sm shadow-2xl border border-slate-100 dark:border-slate-800 transform transition-all flex flex-col items-center text-center animate-in zoom-in-95 duration-200">
            
            <div className="w-16 h-16 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center mb-5 ring-8 ring-red-50/50 dark:ring-red-900/10">
              <span className="material-symbols-outlined text-red-500 text-3xl">delete</span>
            </div>
            
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Delete Chat Session?</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 px-2">
              Are you sure you want to permanently delete <strong className="text-slate-700 dark:text-slate-300 break-words font-semibold">{deleteModalSession.name}</strong>? This action cannot be undone.
            </p>

            <div className="flex items-center gap-3 w-full">
              <button 
                onClick={() => setDeleteModalSession(null)}
                className="flex-1 px-4 py-3 rounded-2xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 transition-all active:scale-[0.98]"
                disabled={deletingSessionId !== null}
              >
                Cancel
              </button>
              <button 
                onClick={confirmDeleteSession}
                disabled={deletingSessionId !== null}
                className="flex-1 px-4 py-3 rounded-2xl font-bold text-white bg-red-500 hover:bg-red-600 hover:shadow-lg hover:shadow-red-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98]"
              >
                {deletingSessionId !== null ? (
                  <span className="material-symbols-outlined text-lg animate-spin">refresh</span>
                ) : (
                  'Delete'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>  
  );
}

export default ChatPage;
