/** API types aligned with AthenIQ API (Azure AD, PascalCase routes) */

// ---- Pagination (all list endpoints) ----
export interface PaginatedList<T> {
  items: T[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

// ---- Chat API (/api/Chat) ----
export interface SendMessageRequest {
  sessionId: string | null;
  message: string;
  streamResponse?: boolean;
}

/** DocumentReferenceDto: citation for RAG answer */
export interface DocumentReferenceDto {
  documentId: string;
  fileName: string;
  excerpt: string;
  relevanceScore: number;
  downloadUrl: string | null;
}

/**
 * RulesDecisionType mirrors backend Domain.Enums.RulesDecisionType
 * 0=Answer, 1=AnswerWithCaution, 2=Clarify, 3=EscalateToHitl, 4=Block
 */
export type RulesDecisionType = 0 | 1 | 2 | 3 | 4;

/** ChatResponseDto: response from POST /api/Chat/message */
export interface SendMessageResponse {
  messageId: string;
  response: string;
  references: DocumentReferenceDto[];
  timestamp: string;
  /** Populated when the pipeline creates a new session */
  sessionId?: string;
  /** Accuracy pipeline decision fields */
  decisionType?: RulesDecisionType;
  confidenceLevel?: string;
  isHitlPending?: boolean;
  hitlReviewId?: string;
  clarificationOptions?: string[];
  decisionExplanation?: string;
}

/** MessageRole: 0 User, 1 Assistant, 2 System */
export type MessageRole = 0 | 1 | 2;

/** Reference item in chat history (DocumentReferenceDto from API) */
export interface ChatHistoryReferenceItem {
  documentId: string;
  fileName: string;
  excerpt: string;
  relevanceScore: number;
  downloadUrl: string | null;
}

export interface ChatHistoryItem {
  id: string;
  sessionId: string;
  content: string;
  role: MessageRole;
  timestamp: string;
  references: ChatHistoryReferenceItem[];
}

export interface ChatSessionItem {
  sessionId: string;
  sessionName: string;
  startedAt: string;
  lastActivityAt: string;
  messageCount: number;
}

/** FeedbackRating: 0 ThumbsDown, 1 ThumbsUp */
export type FeedbackRating = 0 | 1;

export interface SubmitFeedbackRequest {
  messageId: string;
  rating: FeedbackRating;
  comment?: string | null;
}

// ---- Files API (/api/Files) ----
/** ProcessingStatus: 0 Pending, 1 Processing, 2 Completed, 3 Failed */
export type ProcessingStatus = 0 | 1 | 2 | 3;

export interface FileItem {
  id: string;
  fileName: string;
  size: number;
  uploadedAt: string;
  processingStatus: ProcessingStatus;
  contentType: string | null;
  downloadUrl: string | null;
}

export type UploadFileResponse = FileItem;

// ---- Dashboard API (/api/Dashboard) ----
export interface DashboardSummary {
  totalChats: number;
  todayQueries: number;
  feedbackScore: number;
  filesProcessed: number;
  activeSessions: number;
}

export interface RecentChatItem {
  sessionId: string;
  sessionName: string;
  lastActivity: string;
  messageCount: number;
  lastMessage: string;
}

export interface SentimentTrendPoint {
  date: string;
  positive: number;
  negative: number;
}

export interface SentimentResponse {
  positiveFeedback: number;
  negativeFeedback: number;
  sentimentScore: number;
  trend: SentimentTrendPoint[];
}

// ---- Admin API (/api/Admin) ----
export interface AuditLogItem {
  id: string;
  userEmail: string | null;
  action: string;
  entity: string;
  timestamp: string;
  details: string | null;
  ipAddress: string | null;
}

export interface AdminUserDto {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  totalChats: number;
  totalFiles: number;
}

export interface AnalyticsDto {
  totalUsers: number;
  activeUsers: number;
  totalChats: number;
  totalFiles: number;
  averageFeedbackScore: number;
  /** Audit log rows in the last 24 hours (UTC). */
  eventsLast24h: number;
  dailyUsage: Array<{ date: string; users: number; chats: number; files: number }>;
}

// ---- Error format (API returns statusCode, message, errors) ----
export interface ApiErrorBody {
  statusCode: number;
  message: string;
  errors: Record<string, string[]> | null;
}
