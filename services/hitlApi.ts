import { apiGet, apiPost } from './apiClient';
import type { HitlReviewDto } from '../types/api';

/** POST /api/Hitl/reviews */
export async function createHitlReview(dto: Record<string, unknown>, signal?: AbortSignal): Promise<HitlReviewDto> {
  return apiPost<HitlReviewDto>('/api/Hitl/reviews', dto, signal);
}

/** POST /api/Hitl/reviews/{id}/resolve */
export async function resolveHitlReview(
  reviewId: string,
  dto: Record<string, unknown>,
  signal?: AbortSignal
): Promise<HitlReviewDto> {
  return apiPost<HitlReviewDto>(`/api/Hitl/reviews/${encodeURIComponent(reviewId)}/resolve`, dto, signal);
}

/** POST /api/Hitl/reviews/{reviewId}/assign/{assigneeUserId} */
export async function assignHitlReview(
  reviewId: string,
  assigneeUserId: string,
  signal?: AbortSignal
): Promise<HitlReviewDto> {
  return apiPost<HitlReviewDto>(
    `/api/Hitl/reviews/${encodeURIComponent(reviewId)}/assign/${encodeURIComponent(assigneeUserId)}`,
    {},
    signal
  );
}

/** GET /api/Hitl/reviews/{id} */
export async function getHitlReview(reviewId: string, signal?: AbortSignal): Promise<HitlReviewDto> {
  return apiGet<HitlReviewDto>(`/api/Hitl/reviews/${encodeURIComponent(reviewId)}`, undefined, signal);
}

/** GET /api/Hitl/reviews/pending */
export async function getPendingHitlReviews(
  pageNumber = 1,
  pageSize = 20,
  signal?: AbortSignal
): Promise<HitlReviewDto[]> {
  return apiGet<HitlReviewDto[]>('/api/Hitl/reviews/pending', { pageNumber, pageSize }, signal);
}

/** GET /api/Hitl/reviews/session/{sessionId} */
export async function getHitlReviewsBySession(sessionId: string, signal?: AbortSignal): Promise<HitlReviewDto[]> {
  return apiGet<HitlReviewDto[]>(
    `/api/Hitl/reviews/session/${encodeURIComponent(sessionId)}`,
    undefined,
    signal
  );
}

/** POST /api/hitl/golden */
export async function createGoldenAnswer(
  dto: { reviewId: string; overrideAnswer: string; topic: string; expirationMonths: number },
  signal?: AbortSignal
): Promise<any> {
  return apiPost<any>('/api/hitl/golden', dto, signal);
}
