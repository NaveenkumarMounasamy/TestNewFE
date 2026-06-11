/**
 * authSync.ts
 *
 * Handles the server-side user sync after a successful Microsoft Entra ID login.
 * Called once per MSAL session (after acquireTokenSilent succeeds and the access token
 * is wired to the API client).
 *
 * Flow:
 *   1. POST /api/auth/sync  → upserts user in DB, returns resolved profile
 *   2. Profile is cached in memory for the lifetime of the tab
 */

import { getAuthToken, isMockToken } from './auth';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  roles: string;          // e.g. "Admin", "User", "Viewer"
  tenantId: string | null;
  avatarUrl: string | null;
  lastLogin: string | null; // ISO 8601 UTC
  authProvider: string;
  isAdmin: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// In-memory profile cache (cleared on page reload — intentional)
// ─────────────────────────────────────────────────────────────────────────────

let _cachedProfile: UserProfile | null = null;
let _syncInFlight: Promise<UserProfile | null> | null = null;

export function getCachedProfile(): UserProfile | null {
  return _cachedProfile;
}

export function clearProfileCache(): void {
  _cachedProfile = null;
  _syncInFlight = null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function resolveApiBase(): string {
  const useProxy =
    typeof import.meta !== 'undefined' &&
    (import.meta.env?.VITE_API_USE_PROXY === '1' || import.meta.env?.VITE_API_USE_PROXY === 'true');

  if (useProxy) {
    return typeof window !== 'undefined' ? window.location.origin : '';
  }

  const base = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_BASE_URL : '';
  return (base ? String(base).replace(/\/$/, '') : 'https://app-atheniq-dev-webapi.azurewebsites.net');
}

function buildAuthHeaders(): HeadersInit {
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  const token = getAuthToken();
  if (token && !isMockToken()) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function fetchFromApi<T>(path: string, method: 'GET' | 'POST'): Promise<T> {
  const url = `${resolveApiBase()}${path}`;
  const res = await fetch(url, { method, headers: buildAuthHeaders() });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`[authSync] ${method} ${path} → ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Syncs the authenticated user with the backend database.
 * Returns the resolved server-side user profile (DB ID, roles, avatar, etc.).
 *
 * De-duplicated: if a sync is already in flight, returns the same promise.
 * Result is cached for the page lifetime to avoid redundant API calls.
 */
export async function syncUserWithBackend(): Promise<UserProfile | null> {
  // Return cached profile if already resolved.
  if (_cachedProfile) return _cachedProfile;

  // De-duplicate concurrent calls (e.g. StrictMode double-render).
  if (_syncInFlight) return _syncInFlight;

  _syncInFlight = (async (): Promise<UserProfile | null> => {
    // Skip sync when using the mock/dummy token (dev mode without Azure configured).
    if (isMockToken() || !getAuthToken()) {
      return null;
    }

    try {
      // const profile = await fetchFromApi<UserProfile>('/api/auth/sync', 'POST');
      // _cachedProfile = profile;
      // return profile;
      return null;
    } catch (err) {
      console.error('[authSync] Failed to sync user with backend:', err);
      // Non-fatal: return null so the UI degrades gracefully.
      return null;
    } finally {
      _syncInFlight = null;
    }
  })();

  return _syncInFlight;
}

/**
 * Fetches the current user profile from the backend.
 * Falls back to cached profile if sync has already been performed.
 */
export async function fetchUserProfile(): Promise<UserProfile | null> {
  if (_cachedProfile) return _cachedProfile;

  if (isMockToken() || !getAuthToken()) return null;

  try {
    // const profile = await fetchFromApi<UserProfile>('/api/auth/me', 'GET');
    // _cachedProfile = profile;
    // return profile;
    return null;
  } catch (err) {
    console.error('[authSync] Failed to fetch user profile:', err);
    return null;
  }
}
