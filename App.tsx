import React, { useState, useCallback } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { isAdminEmail } from './constants/auth';
import { setAuthToken, setUserEmail, getAuthToken, getUserEmail } from './services/auth';
import { IS_MOCK_MODE } from './components/MsalRoot';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ChatPage from './pages/ChatPage';
import DocumentManagement from './pages/DocumentManagement';
import AuditLogs from './pages/AuditLogs';
import OperationsPage from './pages/OperationsPage';
import UsersPage from './pages/UsersPage';
import Layout from './components/Layout';

const USER_PLACEHOLDER = { name: 'User', avatar: '', role: '' };
const STORAGE_KEYS = {
  user: 'atheniq_dummy_user',
  isLoggedIn: 'atheniq_dummy_is_logged_in',
} as const;

function userFromEmail(email: string, avatar = '', roleHint?: string) {
  return {
    name: email,
    avatar,
    role: roleHint ?? (isAdminEmail(email) ? 'Admin (test)' : 'User (demo)'),
  };
}

/**
 * App when Azure SSO is not configured: dummy login and local state.
 */
export function AppDummy(): React.ReactElement {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.sessionStorage) return !!getAuthToken();
    try {
      return window.sessionStorage.getItem(STORAGE_KEYS.isLoggedIn) === 'true' || !!getAuthToken();
    } catch {
      return !!getAuthToken();
    }
  });
  const [user, setUser] = useState(() => {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      const email = getUserEmail();
      return email ? userFromEmail(email) : USER_PLACEHOLDER;
    }
    try {
      const stored = window.sessionStorage.getItem(STORAGE_KEYS.user);
      if (stored) {
        const parsed = JSON.parse(stored) as { name?: string; avatar?: string; role?: string };
        if (parsed?.name) {
          return {
            name: parsed.name,
            avatar: parsed.avatar ?? '',
            role: parsed.role ?? (isAdminEmail(parsed.name) ? 'Admin (test)' : 'User (demo)'),
          };
        }
      }
    } catch {
      /* ignore */
    }
    const email = getUserEmail();
    return email ? userFromEmail(email) : USER_PLACEHOLDER;
  });

  const handleLogin = useCallback((ssoUser?: { name: string; avatar: string; role: string }) => {
    setAuthToken('mock-jwt-token');
    const email = ssoUser?.name?.trim() ?? null;
    setUserEmail(email);
    const nextUser = email
      ? userFromEmail(email, ssoUser?.avatar ?? '', ssoUser?.role)
      : USER_PLACEHOLDER;
    setUser(nextUser);
    setIsLoggedIn(true);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.setItem(STORAGE_KEYS.isLoggedIn, 'true');
        window.sessionStorage.setItem(STORAGE_KEYS.user, JSON.stringify(nextUser));
      } catch {
        /* ignore storage errors */
      }
    }
    navigate('/chat', { replace: true });
  }, [navigate]);


  const handleSignOut = useCallback(() => {
    setAuthToken(null);
    setUserEmail(null);
    setUser(USER_PLACEHOLDER);
    setIsLoggedIn(false);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.removeItem(STORAGE_KEYS.isLoggedIn);
        window.sessionStorage.removeItem(STORAGE_KEYS.user);
      } catch {
        /* ignore */
      }
    }
    navigate('/login', { replace: true });
  }, [navigate]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage onLogin={handleLogin} useMsal={false} />} />
      <Route
        path="/"
        element={
          isLoggedIn ? (
            <Layout user={user} isAdmin={isAdminEmail(user.name)} onSignOut={handleSignOut} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      >
        <Route index element={<Navigate to="/chat" replace />} />
        <Route
          path="dashboard"
          element={isAdminEmail(user.name) ? <DashboardPage /> : <Navigate to="/chat" replace />}
        />
        <Route path="chat" element={<ChatPage />} />
        <Route
          path="documents"
          element={isAdminEmail(user.name) ? <DocumentManagement /> : <Navigate to="/dashboard" replace />}
        />
        <Route
          path="audit"
          element={isAdminEmail(user.name) ? <AuditLogs /> : <Navigate to="/dashboard" replace />}
        />
        <Route
          path="users"
          element={isAdminEmail(user.name) ? <UsersPage /> : <Navigate to="/dashboard" replace />}
        />
        <Route
          path="operations"
          element={isAdminEmail(user.name) ? <OperationsPage /> : <Navigate to="/dashboard" replace />}
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default AppDummy;
