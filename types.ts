

import type { RulesDecisionType } from './types/api';

export type Page = 'login' | 'dashboard' | 'chat' | 'documents' | 'audit' | 'operations' | 'intelligence' | 'users';

export interface Document {
  id: string;
  name: string;
  type: string;
  size: string;
  status: 'Completed' | 'Processing' | 'Failed';
  uploadDate: string;
}

export interface ChatSession {
  id: string;
  name: string;
  files: string[];
  createdDate: string;
  questions: number;
  lastActive: string;
}

/** Citation from RAG (DocumentReferenceDto) */
export interface MessageReference {
  /** Unique document ID (for authenticated download fallback) */
  fileId?: string | null;
  fileName: string;
  excerpt: string;
  downloadUrl?: string | null;
  /** RAG relevance/similarity score (0–1). Used to filter low-confidence citations. */
  relevanceScore?: number | null;
}

export interface ChatPipelineMeta {
  decisionType?: RulesDecisionType | number;
  confidenceLevel?: string;
  clarificationOptions?: string[];
  decisionExplanation?: string;
  isHitlPending?: boolean;
  hitlTriggered?: boolean;
  hitlReviewId?: string;
  escalationReason?: string;
  intentConfidence?: number;
  ambiguityScore?: number;
  overallConfidence?: number;
  originalQuery?: string;
}

export interface Message {
  id?: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: string;
  sources?: string[];
  /** RAG citations (Source: fileName, excerpt, link) */
  references?: MessageReference[];
  /** Accuracy pipeline (Answer / Clarify / HITL / Block) — assistant messages */
  pipeline?: ChatPipelineMeta;
}
export interface TagLog {
  userId: string;
  question: string;
  response: string;
  accuracy: string;
  confidencePercentage: number;
  source: string;
  feedback: number;
}

export interface TagDistribution {
  mostAccurate: number;
  moderatelyAccurate: number;
  lessAccurate: number;
  noResponse: number;
  ambiguity: number;
  overallPercentage: number;
}

export interface TagSummary {
  tagName: string;
  totalQuestions: number;
  accuracyPercentage: number;
  distribution: TagDistribution;
  topSourceDocument: string;
  actionStatus: number;
  actionStatusLabel: string;
  actionStatusToolTip: string;
  totalLogs: number;
  logs: TagLog[];
}