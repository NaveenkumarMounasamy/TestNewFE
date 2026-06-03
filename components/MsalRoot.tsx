import React, { useState, useEffect } from 'react';
import { MsalProvider } from '@azure/msal-react';
import type { IPublicClientApplication } from '@azure/msal-browser';
import { getMsalInstance } from '../services/msalInstance';
import { isAzureAuthConfigured } from '../services/authConfig';
import { AppDummy } from '../App';
import AppMsal from '../AppMsal';

// ─── Auth Mode ────────────────────────────────────────────────────────────────
// VITE_AUTH_MODE=MOCK  → bypass SSO, auto-login as admin@atheniq.dev (dev only)
// VITE_AUTH_MODE=SSO   → normal MSAL flow
// Unset                → MSAL if Azure creds present, otherwise dummy form login
//
// Production safety: appsettings.Production.json sets AllowHeaderAuthentication=false
// so mock sessions are rejected by the API even if someone tries this in prod.
const AUTH_MODE = (
  typeof import.meta !== 'undefined'
    ? (import.meta.env?.VITE_AUTH_MODE as string | undefined)
    : undefined
)?.toUpperCase() ?? '';

export const IS_MOCK_MODE = AUTH_MODE === 'MOCK';

if (IS_MOCK_MODE) {
  // Visible in dev console so engineers know mock auth is active.
  console.warn(
    '%c[AthenIQ] ⚠ AUTH_MODE=MOCK — SSO bypassed. Auto-login as admin@atheniq.dev. ' +
    'Never use in production.',
    'color: orange; font-weight: bold;'
  );
}

/**
 * When Azure is configured and AUTH_MODE≠MOCK: initializes MSAL and wraps App with MsalProvider.
 * When AUTH_MODE=MOCK or Azure not configured: renders AppDummy (handles auto-login).
 */
export default function MsalRoot(): React.ReactElement {
  const [instance, setInstance] = useState<IPublicClientApplication | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Skip MSAL initialization entirely in MOCK mode.
    if (IS_MOCK_MODE || !isAzureAuthConfigured()) {
      setInstance(null);
      return;
    }
    let cancelled = false;
    getMsalInstance()
      .then((inst) => {
        if (!cancelled && inst) setInstance(inst);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to initialize sign-in');
      });
    return () => { cancelled = true; };
  }, []);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark p-4">
        <div className="text-center text-red-600 dark:text-red-400 max-w-md">
          <p className="font-semibold">Sign-in configuration error</p>
          <p className="text-sm mt-2">{error}</p>
          <p className="text-xs text-slate-500 mt-4">Check VITE_AZURE_CLIENT_ID and VITE_AZURE_TENANT_ID in .env</p>
        </div>
      </div>
    );
  }

  // MOCK mode or no Azure config → AppDummy handles auto-login.
  if (IS_MOCK_MODE || !isAzureAuthConfigured()) {
    return <AppDummy />;
  }

  if (!instance) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="flex flex-col items-center gap-3">
          <span className="material-symbols-outlined animate-spin text-4xl text-primary">progress_activity</span>
          <p className="text-slate-600 dark:text-slate-400 text-sm">Initializing sign-in...</p>
        </div>
      </div>
    );
  }

  return (
    <MsalProvider instance={instance}>
      <AppMsal />
    </MsalProvider>
  );
}
