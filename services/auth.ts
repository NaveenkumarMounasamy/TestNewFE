/**
 * Simple auth token storage for API client.
 * Set token on login; clear on logout. In production, use secure storage + refresh.
 *
 * In dummy mode we also persist these values to sessionStorage so that refresh
 * within the same tab keeps the session alive.
 */
const STORAGE_KEYS = {
  token: 'atheniq_auth_token',
  userEmail: 'atheniq_user_email',
} as const;

function readFromSessionStorage(): { token: string | null; userEmail: string | null } {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return { token: null, userEmail: null };
  }
  try {
    const token = window.sessionStorage.getItem(STORAGE_KEYS.token);
    const userEmail = window.sessionStorage.getItem(STORAGE_KEYS.userEmail);
    return { token, userEmail };
  } catch {
    return { token: null, userEmail: null };
  }
}

function writeTokenToSessionStorage(value: string | null): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    if (value) {
      window.sessionStorage.setItem(STORAGE_KEYS.token, value);
    } else {
      window.sessionStorage.removeItem(STORAGE_KEYS.token);
    }
  } catch {
    // ignore storage errors (e.g. quota, disabled)
  }
}

function writeUserEmailToSessionStorage(value: string | null): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    if (value) {
      window.sessionStorage.setItem(STORAGE_KEYS.userEmail, value);
    } else {
      window.sessionStorage.removeItem(STORAGE_KEYS.userEmail);
    }
  } catch {
    // ignore storage errors (e.g. quota, disabled)
  }
}

const initial = readFromSessionStorage();
let token: string | null = initial.token;
let userEmail: string | null = initial.userEmail;

export function getUserEmail(): string | null {
  return userEmail;
}

export function setUserEmail(email: string | null): void {
  userEmail = email;
  writeUserEmailToSessionStorage(email);
}

/** Token used for dummy SSO (backend will return 401; we don't redirect to login so user can stay in app). */
export const MOCK_TOKEN = 'mock-jwt-token';

export function getAuthToken(): string | null {
  return token;
}

export function setAuthToken(newToken: string | null): void {
  token = newToken;
  writeTokenToSessionStorage(newToken);
}

export function isMockToken(): boolean {
  return token === MOCK_TOKEN;
}

/** Clear token and redirect to login (e.g. on 401). */
export function clearAuthAndRedirectToLogin(): void {
  token = null;
  userEmail = null;
  writeTokenToSessionStorage(null);
  writeUserEmailToSessionStorage(null);
  window.location.pathname = '/login';
}
