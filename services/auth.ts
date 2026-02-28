/**
 * Simple auth token storage for API client.
 * Set token on login; clear on logout. In production, use secure storage + refresh.
 */
let token: string | null = null;
let userEmail: string | null = null;

export function getUserEmail(): string | null {
  return userEmail;
}

export function setUserEmail(email: string | null): void {
  userEmail = email;
}

/** Token used for dummy SSO (backend will return 401; we don't redirect to login so user can stay in app). */
export const MOCK_TOKEN = 'mock-jwt-token';

export function getAuthToken(): string | null {
  return token;
}

export function setAuthToken(newToken: string | null): void {
  token = newToken;
}

export function isMockToken(): boolean {
  return token === MOCK_TOKEN;
}

/** Clear token and redirect to login (e.g. on 401). */
export function clearAuthAndRedirectToLogin(): void {
  token = null;
  userEmail = null;
  window.location.pathname = '/login';
}
