import type { Configuration, RedirectRequest, SilentRequest } from '@azure/msal-browser';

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
 * e.g. api://<backend-app-id>/.default
 */
export const AZURE_API_SCOPE = typeof import.meta !== 'undefined' && import.meta.env?.VITE_AZURE_API_SCOPE
  ? (import.meta.env.VITE_AZURE_API_SCOPE as string).trim()
  : '';

/**
 * domain_hint restricts the Microsoft login picker to organizational accounts only.
 * Set VITE_AZURE_DOMAIN_HINT='' to allow personal accounts as well.
 */
export const AZURE_DOMAIN_HINT = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_AZURE_DOMAIN_HINT !== undefined
  ? (import.meta.env.VITE_AZURE_DOMAIN_HINT as string)
  : 'organizations') || 'organizations';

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

/** Core OpenID Connect + profile scopes for login. */
export const LOGIN_SCOPES = ['User.Read', 'openid', 'profile', 'email'];

/** Scopes to request when acquiring token for API calls. */
export function getApiScopes(): string[] {
  if (AZURE_API_SCOPE) return [AZURE_API_SCOPE];
  return [];
}

/** Combined scopes for token acquisition (API scope first if configured, else login scopes). */
export function getTokenRequestScopes(): string[] {
  const api = getApiScopes();
  return api.length > 0 ? api : LOGIN_SCOPES;
}

/**
 * Standard login redirect request.
 * domain_hint='organizations' eliminates the personal account option in the picker.
 */
export function buildLoginRequest(): RedirectRequest {
  return {
    scopes: LOGIN_SCOPES,
    ...(AZURE_DOMAIN_HINT ? { domainHint: AZURE_DOMAIN_HINT } : {}),
  };
}

/**
 * Silent token request for acquiring an API access token from cache.
 */
export function buildTokenRequest(account: import('@azure/msal-browser').AccountInfo): SilentRequest {
  return {
    scopes: getTokenRequestScopes(),
    account,
    ...(AZURE_DOMAIN_HINT ? { domainHint: AZURE_DOMAIN_HINT } : {}),
  };
}
