import type { Configuration } from '@azure/msal-browser';

/**
 * Azure AD / Entra ID app registration (Application ID).
 * Required for real SSO.
 */
export const AZURE_CLIENT_ID = typeof import.meta !== 'undefined' && import.meta.env?.VITE_AZURE_CLIENT_ID
  ? (import.meta.env.VITE_AZURE_CLIENT_ID as string).trim()
  : '';

/**
 * Azure AD tenant ID.
 * Use 'common' for All Microsoft account users (org + personal). Use your tenant ID for single-tenant only.
 */
export const AZURE_TENANT_ID = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_AZURE_TENANT_ID
  ? (import.meta.env.VITE_AZURE_TENANT_ID as string).trim()
  : '') || 'common';

/**
 * Scope(s) when acquiring token for the backend API.
 * e.g. api://<backend-app-id>/.default or api://<client-id>/.default if API is same app.
 * Leave empty to use only login scopes (backend may still accept the token if configured).
 */
export const AZURE_API_SCOPE = typeof import.meta !== 'undefined' && import.meta.env?.VITE_AZURE_API_SCOPE
  ? (import.meta.env.VITE_AZURE_API_SCOPE as string).trim()
  : '';

export function isAzureAuthConfigured(): boolean {
  return Boolean(AZURE_CLIENT_ID);
}

function getRedirectUri(): string {
  if (typeof window === 'undefined') return '';
  const origin = window.location.origin;
  return origin.endsWith('/') ? origin.slice(0, -1) : origin;
}

/**
 * MSAL browser configuration for use with PublicClientApplication.
 * Only valid when isAzureAuthConfigured() is true.
 * Authority 'common' supports All Microsoft account users (organizational + personal).
 */
export function getMsalConfig(): Configuration {
  const clientId = AZURE_CLIENT_ID;
  if (!clientId) {
    throw new Error('VITE_AZURE_CLIENT_ID is required for MSAL');
  }
  const tenantId = AZURE_TENANT_ID || 'common';
  const authority = `https://login.microsoftonline.com/${tenantId}`;
  return {
    auth: {
      clientId,
      authority,
      redirectUri: getRedirectUri(),
      postLogoutRedirectUri: getRedirectUri(),
      navigateToLoginRequestUrl: true,
    },
    cache: {
      cacheLocation: 'sessionStorage',
      storeAuthStateInCookie: true,
    },
  };
}

/** Scopes to request at login (profile for name/email). */
export const LOGIN_SCOPES = ['User.Read', 'openid', 'profile'];

/** Scopes to request when acquiring token for the backend API. */
export function getApiScopes(): string[] {
  if (AZURE_API_SCOPE) return [AZURE_API_SCOPE];
  return [];
}

/** Scopes to use when acquiring token for API calls (API scope if set, else login scopes). */
export function getTokenRequestScopes(): string[] {
  const api = getApiScopes();
  return api.length > 0 ? api : LOGIN_SCOPES;
}
