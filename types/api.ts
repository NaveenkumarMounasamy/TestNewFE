/** API types aligned with AthenIQ API (.NET camelCase JSON, Pascal-case route segments) */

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
  /** Set when this message is a user's response to a clarification prompt.
   *  Contains the original query that triggered the clarification options. */
  originalQuery?: string | null;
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
  references?: DocumentReferenceDto[];
  timestamp: string;
  sessionName?: string;
  /** Populated when the pipeline creates a new session */
  sessionId?: string;
  /** Accuracy pipeline decision fields */
  decisionType?: RulesDecisionType;
  confidenceLevel?: string;
  isHitlPending?: boolean;
  hitlReviewId?: string;
  clarificationOptions?: string[];
  decisionExplanation?: string;
  hitlTriggered?: boolean;
  escalationReason?: string;
  intentConfidence?: number;
  ambiguityScore?: number;
  overallConfidence?: number;
  originalQuery?: string;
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
  decisionType?: RulesDecisionType;
  confidenceLevel?: string;
  isHitlPending?: boolean;
  hitlReviewId?: string;
  clarificationOptions?: string[];
  decisionExplanation?: string;
  hitlTriggered?: boolean;
  escalationReason?: string;
  intentConfidence?: number;
  ambiguityScore?: number;
  overallConfidence?: number;
  originalQuery?: string;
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
/** ProcessingStatus: 0 Pending, 1 Processing, 2 Completed, 3 Failed, 4 BlobStored, 5 Indexing */
export type ProcessingStatus = 0 | 1 | 2 | 3 | 4 | 5 | 'Pending' | 'Processing' | 'Completed' | 'Failed' | 'BlobStored' | 'Indexing';

export interface FileItem {
  id: string;
  fileName: string;
  size: number;
  uploadedAt: string;
  processingStatus: ProcessingStatus;
  contentType: string | null;
  downloadUrl: string | null;
  errorMessage?: string;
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

export interface DashboardOverview {
  summary: DashboardSummary;
  recentChats: RecentChatItem[];
  sentiment: SentimentResponse;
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
  roles?: string | null;
  lastLogin?: string | null;
  isDisabled?: boolean;
  avatarUrl?: string | null;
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

// ---- Governance (/api/governance) — JWT required ----
export interface DocumentGovernanceSummaryDto {
  totalDocuments: number;
  pendingApproval: number;
  approved: number;
  rejected: number;
  expired: number;
  expiringSoon: number;
  notIndexSynced: number;
}

/** Partial view; extend as UI needs grow */
export interface DocumentGovernanceDto {
  id: string;
  documentId: string;
  fileName: string;
  title?: string;
  approvalStatus?: number;
  domain?: string;
  topic?: string;
  sourceType?: string;
  authorityLevel?: number;
  regions?: string;
  applicableRoles?: string;
  version?: string;
  ownerTeam?: string;
  expiresAt?: string | null;
  approvedAt?: string | null;
  approvedByUserId?: string | null;
  approvalNotes?: string | null;
  rejectionReason?: string | null;
  submittedByUserId?: string;
  isIndexSynced?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubmitDocumentGovernanceDto {
  documentId: string;
  fileName: string;
  title?: string;
  domain?: string;
  topic?: string;
  sourceType?: string;
  authorityLevel?: number;
  regions?: string;
  applicableRoles?: string;
  version?: string;
  ownerTeam?: string;
  expiresAt?: string | null;
}

export interface ApproveDocumentDto {
  approvalNotes: string;
  authorityLevelOverride?: number | null;
  expiresAt?: string | null;
}

export interface RejectDocumentDto {
  rejectionReason: string;
}

// ---- Thresholds (/api/thresholds) — JWT ----
export interface ThresholdProfileDto {
  id?: string;
  profileName?: string;
  description?: string;
  domain?: number | string;
  answerMinIntentConfidence?: number;
  answerMaxAmbiguityScore?: number;
  answerMinAnswerabilityScore?: number;
  cautionMinIntentConfidence?: number;
  cautionMaxIntentConfidence?: number;
  clarifyMaxIntentConfidence?: number;
  clarifyMinAmbiguityScore?: number;
  hitlMinRiskLevel?: number | string;
  hitlMaxIntentConfidence?: number;
  isDefault?: boolean;
  isActive?: boolean;
  isArchived?: boolean;
  version?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ---- Analytics enterprise (/api/analytics) — JWT ----
/** Query window for analytics pipelines */
export type AnalyticsWindowParams = {
  /** ISO8601 */
  from?: string;
  to?: string;
  bucket?: string;
};

/** Generic charts/metrics payloads — refine when building admin analytics UI */
export type JsonRecord = Record<string, unknown>;

// ---- Retrieval / preprocessing — JWT ----
export interface RetrievalSearchBody {
  rawQuery: string;
  userContext?: {
    role?: string;
    region?: string;
    userId?: string;
    channel?: string;
  };
  options?: JsonRecord;
}

export interface QueryPreprocessBody {
  rawQuery: string;
  userContext?: RetrievalSearchBody['userContext'];
}

// ---- HITL (/api/Hitl) ----
/** HitlStatus / HitlPriority / RulesDecisionReason are backend enums (serialized as int or string). */
export interface HitlReviewDto {
  id: string;
  queryId: string;
  sessionId: string;
  originalQuery: string;
  status: number | string;
  priority: number | string;
  triggerReason: number | string;
  requestedByEmail: string;
  assignedToEmail?: string | null;
  candidateDocumentsJson?: string;
  confidenceSnapshotJson?: string;
  resolution?: number | string | null;
  resolutionNotes?: string | null;
  overrideAnswer?: string | null;
  resolvedAt?: string | null;
  slaDeadline: string;
  slaBreached: boolean;
  hoursUntilSla?: number;
  createdAt: string;
}

// ---- Error format (prefer camelCase; backend middleware now emits camelCase) ----
export interface ApiErrorBody {
  statusCode: number;
  message: string;
  errors?: Record<string, string[]> | null;
}

export interface OverallMetrics {
  overallAccuracyPercentage: number;
  totalQuestionsCount: number;
  lastMonthQuestionsCount: number;
  lastMonthQuestionsFormatted: string;
  positiveFeedbackPercentage: number;
  negativeFeedbackPercentage: number;
  noFeedbackPercentage: number;
  noKbResponseCount: number;
  ambiguityCaseCount: number;
  conflictCaseCount: number;
}

export interface AccuracyDistribution {
  mostAccurate: number;
  moderatelyAccurate: number;
  lessAccurate: number;
  noResponse: number;
  ambiguity: number;
  overallPercentage: number;
  conflict: number;
}

export interface KnowledgeGap {
  rank: number;
  tagName: string;
  count: number;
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

export interface DashboardData {
  overallMetrics: OverallMetrics;
  accuracyDistribution: AccuracyDistribution;
  knowledgeGaps: KnowledgeGap[];
  tags: TagSummary[];
  aiSuggestion?: string;
}

export interface SentimentItem {
  name: string;
  value: number;
  color: string;
}
