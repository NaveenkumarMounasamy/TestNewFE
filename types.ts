

import type { RulesDecisionType } from './types/api';

export type Page = 'login' | 'dashboard' | 'chat' | 'documents' | 'audit' | 'operations' | 'intelligence';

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
  fileName: string;
  excerpt: string;
  downloadUrl?: string | null;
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
