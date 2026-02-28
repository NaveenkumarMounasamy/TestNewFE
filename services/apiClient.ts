import { getAuthToken, getUserEmail } from './auth';
import type { ApiErrorBody } from '../types/api';

const DEFAULT_BASE_URL = 'https://app-ai-rag-chat-dev-eus2-01.azurewebsites.net';
const BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
  ? (import.meta.env.VITE_API_BASE_URL as string)
  : DEFAULT_BASE_URL).replace(/\/$/, '');

function getHeaders(json = true): HeadersInit {
  const headers: HeadersInit = {};
  const t = getAuthToken();
  if (t) headers['Authorization'] = `Bearer ${t}`;
  const e = getUserEmail();
  if (e) headers['X-User-Email'] = e;
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: ApiErrorBody
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let body: ApiErrorBody | T | undefined;
  try {
    body = text ? (JSON.parse(text) as T | ApiErrorBody) : undefined;
  } catch {
    body = undefined;
  }

  if (!res.ok) {
    const errBody = body as ApiErrorBody | undefined;
    const detail = errBody?.message ?? (errBody as { detail?: string })?.detail ?? (errBody as { title?: string })?.title ?? res.statusText;
    throw new ApiError(res.status, detail, errBody);
  }

  return (body ?? {}) as T;
}

export async function apiGet<T>(path: string, params?: Record<string, string | number>): Promise<T> {
  const url = new URL(path.startsWith('http') ? path : `${BASE_URL}${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  }
  const res = await fetch(url.toString(), { method: 'GET', headers: getHeaders() });
  return handleResponse<T>(res);
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const url = path.startsWith('http') ? path : `${BASE_URL}${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: getHeaders(),
    body: body != null ? JSON.stringify(body) : undefined,
  });
  return handleResponse<T>(res);
}

export async function apiDelete<T>(path: string): Promise<T> {
  const url = path.startsWith('http') ? path : `${BASE_URL}${path}`;
  const res = await fetch(url, { method: 'DELETE', headers: getHeaders() });
  return handleResponse<T>(res);
}

/** Upload file: do not set Content-Type so browser sets multipart boundary */
export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  const url = path.startsWith('http') ? path : `${BASE_URL}${path}`;
  const headers: HeadersInit = {};
  const t = getAuthToken();
  if (t) headers['Authorization'] = `Bearer ${t}`;
  const e = getUserEmail();
  if (e) headers['X-User-Email'] = e;
  const res = await fetch(url, { method: 'POST', headers, body: formData });
  return handleResponse<T>(res);
}

export function isApiAvailable(): boolean {
  return Boolean(BASE_URL);
}

/** GET /health - no auth (liveness/readiness) */
export async function apiHealth(): Promise<{ status?: string }> {
  const url = `${BASE_URL}/health`;
  const res = await fetch(url, { method: 'GET' });
  const text = await res.text();
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = {};
  }
  if (!res.ok) throw new ApiError(res.status, (body as { message?: string })?.message ?? res.statusText);
  return body as { status?: string };
}
