import { getAuthToken, getUserEmail, isMockToken } from './auth';
import type { ApiErrorBody } from '../types/api';

/** Deployed dev API when `VITE_API_BASE_URL` is unset. */
const DEFAULT_LIVE_BASE = 'https://app-atheniq-dev-webapi.azurewebsites.net';

/** Resolve API host (no trailing slash). */
function resolveConfiguredApiBase(): string {
  if (typeof import.meta === 'undefined') return DEFAULT_LIVE_BASE;
  const fromEnv = import.meta.env?.VITE_API_BASE_URL;
  return (fromEnv != null && String(fromEnv).trim() !== '' ? String(fromEnv).trim() : DEFAULT_LIVE_BASE).replace(/\/$/, '');
}

function isLocalDevHost(hostname: string): boolean {
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0') return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  return false;
}

/**
 * When true, requests use same-origin `/api/...` and Vite proxies to the live API.
 * Evaluated per request so HMR / env changes are respected.
 */
export function isUsingDevProxy(): boolean {
  if (typeof import.meta === 'undefined') return false;
  const flag = import.meta.env.VITE_API_USE_PROXY;
  if (flag === '1' || flag === 'true') return true;
  if (flag === '0' || flag === 'false') return false;

  if (typeof window === 'undefined') return false;
  const { hostname, origin } = window.location;
  if (!isLocalDevHost(hostname)) return false;

  const apiBase = resolveConfiguredApiBase();
  if (!apiBase) return true;
  try {
    return new URL(apiBase).origin !== origin;
  } catch {
    return true;
  }
}

/** URL shown in UI / logs (proxy mode still targets live API via vite.config.ts). */
export function getApiDisplayUrl(): string {
  if (isUsingDevProxy()) {
    const target =
      typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_PROXY_TARGET
        ? String(import.meta.env.VITE_API_PROXY_TARGET).replace(/\/$/, '')
        : DEFAULT_LIVE_BASE;
    return `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'} → ${target}`;
  }
  return resolveConfiguredApiBase() || DEFAULT_LIVE_BASE;
}

/** Optional request timeout for long-running orchestration/chat (ms). 0 disables. */
const REQUEST_TIMEOUT_MS = (() => {
  const raw = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_TIMEOUT_MS : undefined;
  const n = raw != null && String(raw).trim() !== '' ? Number(raw) : 120000;
  return Number.isFinite(n) && n > 0 ? n : 0;
})();

const DEBUG_API =
  typeof import.meta !== 'undefined' && String(import.meta.env?.VITE_DEBUG_API ?? '').toLowerCase() === '1';

function dbg(method: string, url: string, status?: number): void {
  if (!DEBUG_API || typeof console === 'undefined') return;
  if (status != null) console.debug(`[api] ${method} ${url} → ${status}`);
  else console.debug(`[api] ${method} ${url}`);
}

function mergeSignal(base?: AbortSignal): { signal?: AbortSignal; cleanup?: () => void } {
  if (REQUEST_TIMEOUT_MS <= 0) {
    return base ? { signal: base } : {};
  }
  const parent = base;
  const c = new AbortController();
  const t = globalThis.setTimeout(() => {
    try {
      const AbortErr = globalThis.DOMException;
      c.abort(AbortErr ? new AbortErr('Request timed out', 'AbortError') : new Error('Request timed out'));
    } catch {
      c.abort();
    }
  }, REQUEST_TIMEOUT_MS);

  const onParentAbort = () => {
    try {
      c.abort(parent?.reason);
    } catch {
      c.abort();
    }
  };
  if (parent) {
    if (parent.aborted) onParentAbort();
    else parent.addEventListener('abort', onParentAbort, { once: true });
  }

  const cleanup = () => {
    globalThis.clearTimeout(t);
    parent?.removeEventListener('abort', onParentAbort);
  };
  return { signal: c.signal, cleanup };
}

function getHeaders(json = true): HeadersInit {
  const headers: HeadersInit = {};
  const t = getAuthToken();
  if (t && !isMockToken()) headers['Authorization'] = `Bearer ${t}`;
  const e = getUserEmail();
  if (e) headers['X-User-Email'] = e;
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

/** Normalize API error payloads (camelCase controllers + legacy PascalCase middleware). */
export function formatApiErrorBody(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback;
  const r = body as Record<string, unknown>;
  const message = r.message ?? r.Message;
  if (typeof message === 'string' && message !== 'Validation failed') return message;

  const errors = r.errors ?? r.Errors;
  if (errors && typeof errors === 'object') {
    const parts: string[] = [];
    for (const val of Object.values(errors as Record<string, unknown>)) {
      if (Array.isArray(val)) parts.push(...val.map(String));
      else if (typeof val === 'string') parts.push(val);
    }
    if (parts.length > 0) return parts.join(' ');
  }

  if (typeof message === 'string') return message;
  const detail = r.detail ?? r.title ?? r.Title;
  if (typeof detail === 'string') return detail;
  return fallback;
}

function pickApiErrorDetail(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  return formatApiErrorBody(body, '');
}

export function getApiBaseUrl(): string {
  return isUsingDevProxy() ? (typeof window !== 'undefined' ? window.location.origin : '') : resolveConfiguredApiBase();
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: ApiErrorBody | unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }

  isUnauthorized(): boolean {
    return this.status === 401;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let body: ApiErrorBody | T | unknown = undefined;
  try {
    body = text ? (JSON.parse(text) as ApiErrorBody | T) : undefined;
  } catch {
    body = undefined;
  }

  if (!res.ok) {
    const errBody = body;
    const detail =
      pickApiErrorDetail(body) ||
      (typeof body === 'object' && body && 'errors' in (body as object) ? 'Validation failed' : undefined) ||
      res.statusText;
    throw new ApiError(res.status, detail || res.statusText, errBody as ApiErrorBody | undefined);
  }

  return (body ?? {}) as T;
}

function resolveRequestUrl(path: string, params?: Record<string, string | number>): string {
  let urlStr: string;
  if (path.startsWith('http')) {
    urlStr = path;
  } else if (isUsingDevProxy()) {
    urlStr = new URL(path, window.location.origin).toString();
  } else {
    urlStr = `${resolveConfiguredApiBase()}${path}`;
  }
  if (params) {
    const u = new URL(urlStr);
    Object.entries(params).forEach(([k, v]) => {
      if (v != null) {
        u.searchParams.set(k, String(v));
      }
    });
    return u.toString();
  }
  return urlStr;
}

export async function apiGet<T>(path: string, params?: Record<string, string | number>, signal?: AbortSignal): Promise<T> {
  const url = resolveRequestUrl(path, params);
  const { signal: sig, cleanup } = mergeSignal(signal);
  dbg('GET', url);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: getHeaders(),
      ...(sig ? { signal: sig } : {}),
    });
    dbg('GET', url, res.status);
    return handleResponse<T>(res);
  } finally {
    cleanup?.();
  }
}

export async function apiGetBlob(path: string, params?: Record<string, string | number>, signal?: AbortSignal): Promise<{ blob: Blob, filename: string }> {
  const url = resolveRequestUrl(path, params);
  const { signal: sig, cleanup } = mergeSignal(signal);
  dbg('GET', url + ' (blob)');
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: getHeaders(false), // skip application/json
      ...(sig ? { signal: sig } : {}),
    });
    dbg('GET', url + ' (blob)', res.status);
    
    if (!res.ok) {
      const text = await res.text();
      let body: unknown;
      try { body = text ? JSON.parse(text) : undefined; } catch { body = undefined; }
      throw new ApiError(res.status, res.statusText, body);
    }
    
    let filename = 'export.csv';
    const cd = res.headers.get('Content-Disposition');
    if (cd && cd.includes('filename=')) {
      const parts = cd.split('filename=');
      if (parts.length > 1) {
        filename = parts[1].replace(/["']/g, '');
      }
    }
    
    const blob = await res.blob();
    return { blob, filename };
  } finally {
    cleanup?.();
  }
}

export async function apiPost<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const url = resolveRequestUrl(path);
  const { signal: sig, cleanup } = mergeSignal(signal);
  dbg('POST', url);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: getHeaders(),
      body: body != null ? JSON.stringify(body) : undefined,
      signal: sig,
    });
    dbg('POST', url, res.status);
    return handleResponse<T>(res);
  } finally {
    cleanup?.();
  }
}

export async function apiPut<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const url = resolveRequestUrl(path);
  const { signal: sig, cleanup } = mergeSignal(signal);
  dbg('PUT', url);
  try {
    const res = await fetch(url, {
      method: 'PUT',
      headers: getHeaders(),
      body: body != null ? JSON.stringify(body) : undefined,
      signal: sig,
    });
    dbg('PUT', url, res.status);
    return handleResponse<T>(res);
  } finally {
    cleanup?.();
  }
}

export async function apiPatch<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const url = resolveRequestUrl(path);
  const { signal: sig, cleanup } = mergeSignal(signal);
  dbg('PATCH', url);
  try {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: getHeaders(),
      body: body != null ? JSON.stringify(body) : undefined,
      signal: sig,
    });
    dbg('PATCH', url, res.status);
    return handleResponse<T>(res);
  } finally {
    cleanup?.();
  }
}

export async function apiDelete<T>(path: string, signal?: AbortSignal): Promise<T> {
  const url = resolveRequestUrl(path);
  const { signal: sig, cleanup } = mergeSignal(signal);
  dbg('DELETE', url);
  try {
    const res = await fetch(url, { method: 'DELETE', headers: getHeaders(), signal: sig });
    dbg('DELETE', url, res.status);
    return handleResponse<T>(res);
  } finally {
    cleanup?.();
  }
}

/** Upload file: do not set Content-Type so browser sets multipart boundary */
export async function apiUpload<T>(path: string, formData: FormData, signal?: AbortSignal): Promise<T> {
  const url = resolveRequestUrl(path);
  const headers: HeadersInit = {};
  const t = getAuthToken();
  if (t && !isMockToken()) headers['Authorization'] = `Bearer ${t}`;
  const e = getUserEmail();
  if (e) headers['X-User-Email'] = e;
  const { signal: sig, cleanup } = mergeSignal(signal);
  dbg('POST', `${url} (multipart)`);
  try {
    const res = await fetch(url, { method: 'POST', headers, body: formData, signal: sig });
    dbg('POST', `${url} (multipart)`, res.status);
    return handleResponse<T>(res);
  } finally {
    cleanup?.();
  }
}

export function isApiAvailable(): boolean {
  return isUsingDevProxy() || Boolean(resolveConfiguredApiBase());
}

/** GET /health — no auth (liveness/readiness) */
export async function apiHealth(): Promise<{ status?: string } | unknown> {
  const url = resolveRequestUrl('/health');
  const { signal: sig, cleanup } = mergeSignal();
  dbg('GET', url);
  try {
    const res = await fetch(url, { method: 'GET', signal: sig });
    const text = await res.text();
    let body: unknown = {};
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = {};
    }
    dbg('GET', url, res.status);
    if (!res.ok) throw new ApiError(res.status, formatApiErrorBody(body, res.statusText), body);
    return body;
  } finally {
    cleanup?.();
  }
}
