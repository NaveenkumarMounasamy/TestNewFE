import { apiGet, ApiError } from './apiClient';
import type {
  DashboardData,
  DashboardOverview,
  DashboardSummary,
  RecentChatItem,
  SentimentResponse,
} from '../types/api';

/** GET /api/Dashboard/overview — one request (when API is deployed with overview). */
export async function getDashboardOverview(
  recentLimit = 10,
  sentimentDays = 30
): Promise<DashboardOverview> {
  return apiGet<DashboardOverview>('/api/Dashboard/overview', {
    recentLimit,
    sentimentDays,
  });
}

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
  return apiGet<DashboardData>('/api/Dashboard/chat-summary', { fromDate, toDate, _: Date.now() });
}

export async function getChatSummaryByTag(fromDate: string, toDate: string, sourceFilter?: string): Promise<DashboardData> {
  const params: any = { fromDate, toDate, _: Date.now() };
  if (sourceFilter && sourceFilter !== 'All Results') {
    params.sourceFilter = sourceFilter;
  }
  return apiGet<DashboardData>('/api/Dashboard/chat-tag-intelligence', params);
}

/**
 * Loads dashboard data with minimal wait for KPIs.
 * Uses /overview when available; otherwise summary first, then chats + sentiment in parallel.
 */
export async function loadDashboardData(
  recentLimit = 10,
  sentimentDays = 30
): Promise<DashboardOverview> {
  try {
    return await getDashboardOverview(recentLimit, sentimentDays);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
  }

  const [summary, recentChats, sentiment] = await Promise.all([
    getDashboardSummary(),
    getRecentChats(recentLimit),
    getSentiment(sentimentDays),
  ]);
  return { summary, recentChats, sentiment };
}

/** KPIs only — fastest path for progressive UI when /overview is missing. */
export async function loadDashboardSummaryOnly(): Promise<DashboardSummary> {
  return getDashboardSummary();
}
