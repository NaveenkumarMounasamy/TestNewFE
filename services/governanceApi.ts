import { apiGet, apiPost } from './apiClient';
import type {
  DocumentGovernanceDto,
  DocumentGovernanceSummaryDto,
  SubmitDocumentGovernanceDto,
  ApproveDocumentDto,
  RejectDocumentDto,
} from '../types/api';

/** GET /api/governance/summary */
export async function getGovernanceSummary(signal?: AbortSignal): Promise<DocumentGovernanceSummaryDto> {
  return apiGet<DocumentGovernanceSummaryDto>('/api/governance/summary', undefined, signal);
}

/** GET /api/governance/documents/pending */
export async function getGovernancePending(
  page = 1,
  pageSize = 20,
  signal?: AbortSignal
): Promise<DocumentGovernanceDto[]> {
  return apiGet<DocumentGovernanceDto[]>('/api/governance/documents/pending', { page, pageSize }, signal);
}

/** GET /api/governance/documents/expiring-soon */
export async function getGovernanceExpiringSoon(
  daysAhead = 30,
  signal?: AbortSignal
): Promise<DocumentGovernanceDto[]> {
  return apiGet<DocumentGovernanceDto[]>('/api/governance/documents/expiring-soon', { daysAhead }, signal);
}

/** GET /api/governance/documents/{documentId} */
export async function getGovernanceByDocumentId(documentId: string, signal?: AbortSignal): Promise<DocumentGovernanceDto> {
  const enc = encodeURIComponent(documentId);
  return apiGet<DocumentGovernanceDto>(`/api/governance/documents/${enc}`, undefined, signal);
}

/** POST /api/governance/documents/submit */
export async function submitGovernanceDocument(
  dto: SubmitDocumentGovernanceDto,
  signal?: AbortSignal
): Promise<DocumentGovernanceDto> {
  return apiPost<DocumentGovernanceDto>('/api/governance/documents/submit', dto, signal);
}

/** POST /api/governance/documents/{recordId}/approve */
export async function approveGovernanceDocument(
  recordId: string,
  dto: ApproveDocumentDto,
  signal?: AbortSignal
): Promise<DocumentGovernanceDto> {
  return apiPost<DocumentGovernanceDto>(
    `/api/governance/documents/${encodeURIComponent(recordId)}/approve`,
    dto,
    signal
  );
}

/** POST /api/governance/documents/{recordId}/reject */
export async function rejectGovernanceDocument(
  recordId: string,
  dto: RejectDocumentDto,
  signal?: AbortSignal
): Promise<DocumentGovernanceDto> {
  return apiPost<DocumentGovernanceDto>(
    `/api/governance/documents/${encodeURIComponent(recordId)}/reject`,
    dto,
    signal
  );
}

/** POST /api/governance/documents/{recordId}/revoke */
export async function revokeGovernanceDocument(
  recordId: string,
  reason: string,
  signal?: AbortSignal
): Promise<DocumentGovernanceDto> {
  return apiPost<DocumentGovernanceDto>(
    `/api/governance/documents/${encodeURIComponent(recordId)}/revoke`,
    { reason },
    signal
  );
}
