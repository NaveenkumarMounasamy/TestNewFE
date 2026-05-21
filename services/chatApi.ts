import { apiGet, apiPost, apiDelete } from './apiClient';
import type {
  SendMessageRequest,
  SendMessageResponse,
  ChatHistoryItem,
  ChatSessionItem,
  SubmitFeedbackRequest,
} from '../types/api';

/** POST /api/Chat/message */
export async function sendMessage(payload: SendMessageRequest): Promise<SendMessageResponse> {
  return apiPost<SendMessageResponse>('/api/Chat/message', payload);
}

/** GET /api/Chat/history/{sessionId} */
export async function getChatHistory(sessionId: string): Promise<ChatHistoryItem[]> {
  return apiGet<ChatHistoryItem[]>(`/api/Chat/history/${encodeURIComponent(sessionId)}`);
}

/** GET /api/Chat/sessions */
export async function getSessions(pageNumber = 1, pageSize = 10): Promise<ChatSessionItem[]> {
  return apiGet<ChatSessionItem[]>('/api/Chat/sessions', { pageNumber, pageSize });
}

/** POST /api/Chat/sessions – create a new chat session (201 Created). Body optional: { sessionName: "string-or-null" }. */
export async function createSession(sessionName?: string | null): Promise<ChatSessionItem> {
  const body = sessionName != null && sessionName !== '' ? { sessionName } : {};
  return apiPost<ChatSessionItem>('/api/Chat/sessions', body);
}

/** DELETE /api/Chat/sessions/{sessionId} */
export async function deleteSession(sessionId: string): Promise<{ message: string }> {
  return apiDelete<{ message: string }>(`/api/Chat/sessions/${encodeURIComponent(sessionId)}`);
}

/** POST /api/Chat/feedback - rating: 0 ThumbsDown, 1 ThumbsUp */
export async function submitFeedback(payload: SubmitFeedbackRequest): Promise<{ message: string }> {
  return apiPost<{ message: string }>('/api/Chat/feedback', payload);
}
