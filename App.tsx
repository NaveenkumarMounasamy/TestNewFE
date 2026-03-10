import React, { useState, useCallback } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { setAuthToken, setUserEmail } from './services/auth';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ChatPage from './pages/ChatPage';
import DocumentManagement from './pages/DocumentManagement';
import AuditLogs from './pages/AuditLogs';
import Layout from './components/Layout';

const USER_PLACEHOLDER = { name: 'User', avatar: '', role: '' };
const STORAGE_KEYS = {
  user: 'atheniq_dummy_user',
  isLoggedIn: 'atheniq_dummy_is_logged_in',
} as const;

/**
 * App when Azure SSO is not configured: dummy login and local state.
 */
export function AppDummy(): React.ReactElement {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    try {
      return window.sessionStorage.getItem(STORAGE_KEYS.isLoggedIn) === 'true';
    } catch {
      return false;
    }
  });
  const [user, setUser] = useState<{ name: string; avatar: string; role: string }>(() => {
    if (typeof window === 'undefined' || !window.sessionStorage) return USER_PLACEHOLDER;
    try {
      const stored = window.sessionStorage.getItem(STORAGE_KEYS.user);
      if (!stored) return USER_PLACEHOLDER;
      const parsed = JSON.parse(stored) as { name?: string; avatar?: string; role?: string };
      if (!parsed || typeof parsed.name !== 'string') return USER_PLACEHOLDER;
      return {
        name: parsed.name,
        avatar: parsed.avatar ?? '',
        role: parsed.role ?? '',
      };
    } catch {
      return USER_PLACEHOLDER;
    }
  });

  const handleLogin = useCallback((ssoUser?: { name: string; avatar: string; role: string }) => {
    setAuthToken('mock-jwt-token');
    setUserEmail(ssoUser?.name ?? null);
    const nextUser = ssoUser ?? USER_PLACEHOLDER;
    setUser(nextUser);
    setIsLoggedIn(true);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.setItem(STORAGE_KEYS.isLoggedIn, 'true');
        window.sessionStorage.setItem(STORAGE_KEYS.user, JSON.stringify(nextUser));
      } catch {
        // ignore storage errors
      }
    }
    navigate('/chat', { replace: true });
  }, [navigate]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage onLogin={handleLogin} useMsal={false} />} />
      <Route
        path="/"
        element={
          isLoggedIn ? (
            <Layout user={user} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      >
        <Route index element={<Navigate to="/chat" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="documents" element={<DocumentManagement />} />
        <Route path="audit" element={<AuditLogs />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default AppDummy;
