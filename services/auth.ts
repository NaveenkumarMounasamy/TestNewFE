/**
 * Auth token storage for API client — MSAL or dummy SSO.
 * Dev: optionally persists to sessionStorage so reload keeps session (see keys below).
 */

const STORAGE_TOKEN = 'atheniq.fe.sessionToken';
const STORAGE_EMAIL = 'atheniq.fe.userEmail';

let token: string | null = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(STORAGE_TOKEN) : null;
let userEmail: string | null =
  typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(STORAGE_EMAIL) : null;

export function getUserEmail(): string | null {
  return userEmail;
}

export function setUserEmail(email: string | null): void {
  userEmail = email;
  try {
    if (email != null && email !== '') sessionStorage.setItem(STORAGE_EMAIL, email);
    else sessionStorage.removeItem(STORAGE_EMAIL);
  } catch {
    /* ignore quota / SSR */
  }
}

/** Dummy-login token (JWT auth on backend rejects it; APIs that use X-User-Email still work). */
export const MOCK_TOKEN = 'mock-jwt-token';

export function getAuthToken(): string | null {
  return token;
}

export function setAuthToken(newToken: string | null): void {
  token = newToken;
  try {
    if (newToken != null && newToken !== '') sessionStorage.setItem(STORAGE_TOKEN, newToken);
    else sessionStorage.removeItem(STORAGE_TOKEN);
  } catch {
    /* ignore */
  }
}

export function isMockToken(): boolean {
  return token === MOCK_TOKEN;
}

/** Clear credentials and navigate to login (e.g. on 401 for protected endpoints). */
export function clearAuthAndRedirectToLogin(): void {
  setAuthToken(null);
  setUserEmail(null);
  window.location.pathname = '/login';
}
