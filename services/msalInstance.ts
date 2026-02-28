import { PublicClientApplication } from '@azure/msal-browser';
import { isAzureAuthConfigured, getMsalConfig } from './authConfig';

let msalInstance: PublicClientApplication | null = null;

/**
 * Get or create the MSAL instance. Returns null if Azure auth is not configured.
 */
export async function getMsalInstance(): Promise<PublicClientApplication | null> {
  if (!isAzureAuthConfigured()) return null;
  if (msalInstance) return msalInstance;
  const config = getMsalConfig();
  msalInstance = new PublicClientApplication(config);
  await msalInstance.initialize();
  return msalInstance;
}

export function hasMsalInstance(): boolean {
  return msalInstance !== null;
}
