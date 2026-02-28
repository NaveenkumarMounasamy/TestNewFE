
export type Page = 'login' | 'dashboard' | 'chat' | 'documents' | 'audit' | 'intelligence';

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

export interface Message {
  id?: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: string;
  sources?: string[];
  /** RAG citations (Source: fileName, excerpt, link) */
  references?: MessageReference[];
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