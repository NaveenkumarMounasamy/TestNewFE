import React, { useState, useEffect } from 'react';
import { MsalProvider } from '@azure/msal-react';
import type { IPublicClientApplication } from '@azure/msal-browser';
import { getMsalInstance } from '../services/msalInstance';
import { isAzureAuthConfigured } from '../services/authConfig';
import { AppDummy } from '../App';
import AppMsal from '../AppMsal';

/**
 * When Azure is configured: initializes MSAL and wraps App with MsalProvider.
 * When not: renders AppDummy (dummy login flow).
 */
export default function MsalRoot(): React.ReactElement {
  const [instance, setInstance] = useState<IPublicClientApplication | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAzureAuthConfigured()) {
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

  if (isAzureAuthConfigured() && !instance) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="flex flex-col items-center gap-3">
          <span className="material-symbols-outlined animate-spin text-4xl text-primary">progress_activity</span>
          <p className="text-slate-600 dark:text-slate-400 text-sm">Initializing sign-in...</p>
        </div>
      </div>
    );
  }

  if (instance) {
    return (
      <MsalProvider instance={instance}>
        <AppMsal />
      </MsalProvider>
    );
  }

  return <AppDummy />;
}
