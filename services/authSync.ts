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

/**
 * Raw shape returned by the backend's UserProfileResponse DTO.
 * Field names match the JSON camelCase serialization.
 */
interface BackendUserProfileResponse {
  id: string;
  email: string;
  name: string;
  roles: string;
  tenantId: string | null;
  avatarUrl: string | null;
  lastLogin: string | null;
  authProvider: string;
  isAdmin: boolean;
}

function mapBackendProfile(raw: BackendUserProfileResponse): UserProfile {
  return {
    id:           raw.id,
    email:        raw.email,
    name:         raw.name,
    roles:        raw.roles ?? 'User',
    tenantId:     raw.tenantId ?? null,
    avatarUrl:    raw.avatarUrl ?? null,
    lastLogin:    raw.lastLogin ?? null,
    authProvider: raw.authProvider ?? 'MicrosoftEntra',
    // Trust the backend's computed isAdmin — it uses the Azure AD group mapping.
    isAdmin:      raw.isAdmin ?? (raw.roles ?? '').toLowerCase().includes('admin'),
  };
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
      const raw = await fetchFromApi<BackendUserProfileResponse>('/api/auth/sync', 'POST');
      const profile = mapBackendProfile(raw);
      _cachedProfile = profile;
      return profile;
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
    const raw = await fetchFromApi<BackendUserProfileResponse>('/api/auth/me', 'GET');
    const profile = mapBackendProfile(raw);
    _cachedProfile = profile;
    return profile;
  } catch (err) {
    console.error('[authSync] Failed to fetch user profile:', err);
    return null;
  }
}
