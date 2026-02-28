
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
