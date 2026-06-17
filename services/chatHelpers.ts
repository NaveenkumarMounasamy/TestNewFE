import type { ChatHistoryItem, ChatSessionItem } from '../types/api';
import type { Message } from '../types';

/** Helper to ensure backend ISO strings without offsets are explicitly treated as UTC */
function parseAsUtc(iso: string): Date {
  // If the string lacks 'Z' and has no explicit timezone offset, force UTC parsing
  if (!iso.endsWith('Z') && !iso.match(/[-+]\d{2}:\d{2}$/) && iso.includes('T')) {
    return new Date(iso + 'Z');
  }
  return new Date(iso);
}

/** Format ISO timestamp to short time for display */
export function formatMessageTime(iso: string): string {
  try {
    const d = parseAsUtc(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

/** Format ISO to relative or short date for session list */
export function formatSessionTime(iso: string): string {
  try {
    const d = parseAsUtc(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));
    if (diffDays === 0) return 'TODAY, ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (diffDays === 1) return 'YESTERDAY, ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (diffDays < 7) return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
  } catch {
    return iso;
  }
}

/** Hackathon paired-turn shape (optional); live API uses per-message ChatHistoryItem. */
type HistoryTurnItem = ChatHistoryItem & {
  userQuestion?: string;
  chatAnswer?: string;
};

/** Map one API history row to UI messages (supports both API shapes). */
export function historyItemToMessage(item: HistoryTurnItem): Message[] {
  // Hackathon paired-turn format (userQuestion + chatAnswer on one row)
  if (item.userQuestion || item.chatAnswer) {
    const messages: Message[] = [];
    if (item.userQuestion) {
      messages.push({
        id: `${item.id}-user`,
        role: 'user',
        content: item.userQuestion,
        timestamp: formatMessageTime(item.timestamp),
      });
    }
    if (item.chatAnswer) {
      messages.push({
        id: String(item.id),
        role: 'ai',
        content: item.chatAnswer,
        timestamp: formatMessageTime(item.timestamp),
        references: item.references?.length
          ? item.references.map((r) => ({
              fileId: r.documentId ?? null,
              fileName: r.fileName,
              excerpt: r.excerpt,
              downloadUrl: r.downloadUrl ?? null,
              relevanceScore: r.relevanceScore ?? null,
            }))
          : undefined,
      });
    }
    return messages;
  }

  // Standard API: one row per message (role 0 = user, 1 = assistant)
  if (item.content != null && item.content !== '') {
    const isAi = String(item.role) === '1' || String(item.role).toLowerCase() === 'assistant';

    // Only populate UI-safe pipeline properties (clarificationOptions, isHitlPending, originalQuery)
    const pipeline = (isAi && (item.isHitlPending || (item.clarificationOptions && item.clarificationOptions.length > 0)))
      ? {
          isHitlPending: item.isHitlPending ?? false,
          clarificationOptions: item.clarificationOptions,
          originalQuery: item.originalQuery,
        }
      : undefined;

    return [
      {
        id: item.id,
        role: isAi ? 'ai' : 'user',
        content: item.content,
        timestamp: formatMessageTime(item.timestamp),
        references: item.references?.length
          ? item.references.map((r) => ({
              fileId: r.documentId ?? null,
              fileName: r.fileName,
              excerpt: r.excerpt,
              downloadUrl: r.downloadUrl ?? null,
              relevanceScore: r.relevanceScore ?? null,
            }))
          : undefined,
        pipeline: pipeline,
      },
    ];
  }

  return [];
}

/** UI-friendly session for sidebar (from API or mock) */
export interface SessionDisplay {
  id: string;
  name: string;
  lastActive: string;
  messageCount: number;
}

export function sessionItemToDisplay(s: ChatSessionItem): SessionDisplay {
  return {
    id: s.sessionId,
    name: s.sessionName,
    lastActive: formatSessionTime(s.lastActivityAt),
    messageCount: s.messageCount,
  };
}

/** True when overall routing confidence is below 25% (mandatory HITL threshold). */
export function isMandatoryHitlConfidence(overall?: number | null): boolean {
  return overall != null && overall < 0.25;
}

export function formatConfidencePercent(value?: number | null): string {
  if (value == null || Number.isNaN(value)) return '—';
  return `${Math.round(value * 100)}%`;
}

/** Label for RulesDecisionType (backend enum as int). */
export function describeRulesDecision(decisionType?: number | null): string {
  switch (decisionType) {
    case 0:
      return 'Answer';
    case 1:
      return 'Answer with caution';
    case 2:
      return 'Clarification';
    case 3:
      return 'HITL review';
    case 4:
      return 'Blocked';
    default:
      return decisionType != null ? `Decision (${decisionType})` : '';
  }
}

/** Format bytes to human-readable string (KB, MB, GB, etc.) */
export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
