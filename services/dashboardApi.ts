import { apiGet } from './apiClient';
import type {
  DashboardData,
  DashboardSummary,
  RecentChatItem,
  SentimentResponse,
} from '../types/api';

/** GET /api/Dashboard/summary */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  return apiGet<DashboardSummary>('/api/Dashboard/summary');
}

/** GET /api/Dashboard/recent-chats */
export async function getRecentChats(limit = 10): Promise<RecentChatItem[]> {
  return apiGet<RecentChatItem[]>('/api/Dashboard/recent-chats', { limit });
}

/** GET /api/Dashboard/sentiment */
export async function getSentiment(days = 30): Promise<SentimentResponse> {
  return apiGet<SentimentResponse>('/api/Dashboard/sentiment', { days });
}

/** GET /api/Dashboard/chat-summary */
export async function getChatSummary(fromDate: string, toDate: string): Promise<DashboardData> {
  return apiGet<DashboardData>('/api/Dashboard/chat-summary', { fromDate, toDate });
}

export async function getChatSummaryByTag(fromDate: string, toDate: string): Promise<DashboardData> {
  return apiGet<DashboardData>('/api/Dashboard/chat-tag-intelligence', { fromDate, toDate });
}