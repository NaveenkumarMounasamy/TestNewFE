import React, { useEffect, useCallback, useRef } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useIsAuthenticated, useAccount, useMsal } from '@azure/msal-react';
import { InteractionStatus, InteractionRequiredAuthError } from '@azure/msal-browser';
import { setAuthToken, setUserEmail } from './services/auth';
import { buildLoginRequest, buildTokenRequest, getTokenRequestScopes } from './services/authConfig';
import { syncUserWithBackend, clearProfileCache, type UserProfile } from './services/authSync';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ChatPage from './pages/ChatPage';
import DocumentManagement from './pages/DocumentManagement';
import AuditLogs from './pages/AuditLogs';
import OperationsPage from './pages/OperationsPage';
import UsersPage from './pages/UsersPage';
import Layout from './components/Layout';
import RoleGuard from './components/RoleGuard';
import UnauthorizedPage from './pages/UnauthorizedPage';

const USER_PLACEHOLDER = { name: 'User', avatar: '', role: '' };

function accountToUser(account: { name?: string; username?: string }, profile: UserProfile | null): {
  name: string; avatar: string; role: string;
} {
  const name = profile?.name || account?.name || account?.username || 'User';
  return {
    name,
    avatar: profile?.avatarUrl ?? '',
    role: profile?.roles ?? 'User',
  };
}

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
 * After token acquisition, syncs the user with the backend DB and uses the
 * server-resolved profile (roles, avatar, DB ID) for all downstream components.
 */
export default function AppMsal(): React.ReactElement {
  const { instance, accounts, inProgress } = useMsal();
  const isAuthenticated = useIsAuthenticated();
  const account = useAccount(accounts[0] || null);
  const [serverProfile, setServerProfile] = React.useState<UserProfile | null>(null);
  const syncCalledRef = useRef(false);

  const isLoggedIn = isAuthenticated && !!account;
  const user = account ? accountToUser(account, serverProfile) : USER_PLACEHOLDER;
  const isAdmin = serverProfile?.isAdmin ?? false;

  const isHandlingRedirect = inProgress === InteractionStatus.Startup || inProgress === InteractionStatus.HandleRedirect;
  const msalLoading = inProgress !== InteractionStatus.None;
  const showLogin = !isLoggedIn && !msalLoading;

  // Acquire access token silently, wire it to the API client, then sync user with backend.
  useEffect(() => {
    if (!instance || !account || inProgress !== InteractionStatus.None) return;

    setUserEmail(account.username || account.name || null);
    const tokenRequest = buildTokenRequest(account);

    instance.acquireTokenSilent(tokenRequest)
      .then(async (response) => {
        if (response?.accessToken) {
          setAuthToken(response.accessToken);

          // Sync once per session (guard against StrictMode double-invocation).
          if (!syncCalledRef.current) {
            syncCalledRef.current = true;
            const profile = await syncUserWithBackend();
            setServerProfile(profile);
          }
        }
      })
      .catch((err) => {
        if (err instanceof InteractionRequiredAuthError) {
          // Token expired or consent needed — redirect to Microsoft login.
          const scopes = getTokenRequestScopes();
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
    clearProfileCache();
    syncCalledRef.current = false;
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
        path="/unauthorized"
        element={<UnauthorizedPage />}
      />
      <Route
        path="/"
        element={
          isHandlingRedirect ? (
            <RedirectLoadingScreen />
          ) : showLogin ? (
            <Navigate to="/login" replace />
          ) : (
            <Layout user={user} isAdmin={isAdmin} onSignOut={handleSignOut} />
          )
        }
      >
        <Route index element={<Navigate to="/chat" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="chat" element={<ChatPage />} />
        {/* Admin-only routes: guarded by server-resolved role */}
        <Route path="documents" element={
          <RoleGuard allowed={['Admin']} isAdmin={isAdmin} serverProfile={serverProfile}>
            <DocumentManagement />
          </RoleGuard>
        } />
        <Route path="audit" element={
          <RoleGuard allowed={['Admin']} isAdmin={isAdmin} serverProfile={serverProfile}>
            <AuditLogs />
          </RoleGuard>
        } />
        <Route path="users" element={
          <RoleGuard allowed={['Admin']} isAdmin={isAdmin} serverProfile={serverProfile}>
            <UsersPage />
          </RoleGuard>
        } />
        <Route path="operations" element={
          <RoleGuard allowed={['Admin']} isAdmin={isAdmin} serverProfile={serverProfile}>
            <OperationsPage />
          </RoleGuard>
        } />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
