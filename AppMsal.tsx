import React, { useEffect, useCallback } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useIsAuthenticated, useAccount, useMsal } from '@azure/msal-react';
import { InteractionStatus, InteractionRequiredAuthError } from '@azure/msal-browser';
import { setAuthToken, setUserEmail } from './services/auth';
import { getTokenRequestScopes } from './services/authConfig';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ChatPage from './pages/ChatPage';
import DocumentManagement from './pages/DocumentManagement';
import AuditLogs from './pages/AuditLogs';
import OperationsPage from './pages/OperationsPage';
import Layout from './components/Layout';

const USER_PLACEHOLDER = { name: 'User', avatar: '', role: '' };

function accountToUser(account: { name?: string; username?: string }): { name: string; avatar: string; role: string } {
  const name = account?.name || account?.username || 'User';
  return { name, avatar: '', role: '' };
}

/** Show this while MSAL is handling redirect (so we don't flash login before accounts are ready). */
function RedirectLoadingScreen(): React.ReactElement {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background-light dark:bg-background-dark gap-3">
      <span className="material-symbols-outlined animate-spin text-4xl text-primary">progress_activity</span>
      <p className="text-slate-600 dark:text-slate-400 text-sm font-medium">Signing you in...</p>
    </div>
  );
}

/**
 * App when Azure SSO is configured: uses MSAL (must be rendered inside MsalProvider).
 */
export default function AppMsal(): React.ReactElement {
  const { instance, accounts, inProgress } = useMsal();
  const isAuthenticated = useIsAuthenticated();
  const account = useAccount(accounts[0] || null);

  const isLoggedIn = isAuthenticated && !!account;
  const user = account ? accountToUser(account) : USER_PLACEHOLDER;

  const isHandlingRedirect = inProgress === InteractionStatus.Startup || inProgress === InteractionStatus.HandleRedirect;
  const msalLoading = inProgress !== InteractionStatus.None;
  const showLogin = !isLoggedIn && !msalLoading;

  // Sync access token and email to auth.ts for apiClient (supports all Microsoft account users)
  useEffect(() => {
    if (!instance || !account || inProgress !== InteractionStatus.None) return;
    setUserEmail(account.username || account.name || null);
    const scopes = getTokenRequestScopes();
    instance.acquireTokenSilent({ scopes, account })
      .then((response) => {
        if (response?.accessToken) setAuthToken(response.accessToken);
      })
      .catch((err) => {
        if (err instanceof InteractionRequiredAuthError) {
          instance.acquireTokenRedirect({ scopes, account }).catch(() => setAuthToken(null));
        } else {
          setAuthToken(null);
        }
      });
  }, [instance, account, inProgress]);

  const handleSignOut = useCallback(() => {
    if (!instance) return;
    setAuthToken(null);
    setUserEmail(null);
    const origin = typeof window !== 'undefined' ? window.location.origin.replace(/\/$/, '') : '';
    instance.logoutRedirect({
      account: account ?? undefined,
      postLogoutRedirectUri: origin || undefined,
    });
  }, [instance, account]);

  return (
    <Routes>
      <Route
        path="/login"
        element={
          isLoggedIn ? (
            <Navigate to="/" replace />
          ) : (
            <LoginPage onLogin={() => {}} useMsal instance={instance ?? null} inProgress={inProgress} />
          )
        }
      />
      <Route
        path="/"
        element={
          isHandlingRedirect ? (
            <RedirectLoadingScreen />
          ) : showLogin ? (
            <Navigate to="/login" replace />
          ) : (
            <Layout user={user} onSignOut={handleSignOut} />
          )
        }
      >
        <Route index element={<Navigate to="/chat" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="documents" element={<DocumentManagement />} />
        <Route path="audit" element={<AuditLogs />} />
        <Route path="operations" element={<OperationsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
