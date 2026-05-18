import React, { useState, useCallback } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { isAdminEmail } from './constants/auth';
import { setAuthToken, setUserEmail, getAuthToken, getUserEmail } from './services/auth';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ChatPage from './pages/ChatPage';
import DocumentManagement from './pages/DocumentManagement';
import AuditLogs from './pages/AuditLogs';
import OperationsPage from './pages/OperationsPage';
import Layout from './components/Layout';

const USER_PLACEHOLDER = { name: 'User', avatar: '', role: '' };

/**
 * App when Azure SSO is not configured: dummy login and local state.
 */
export function AppDummy(): React.ReactElement {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState(() => !!getAuthToken());
  const [user, setUser] = useState(() => {
    const email = getUserEmail();
    if (!email) return USER_PLACEHOLDER;
    return {
      name: email,
      avatar: '',
      role: isAdminEmail(email) ? 'Admin (test)' : 'User (demo)',
    };
  });

  const handleLogin = useCallback((ssoUser?: { name: string; avatar: string; role: string }) => {
    setAuthToken('mock-jwt-token');
    const email = ssoUser?.name?.trim() ?? null;
    setUserEmail(email);
    setUser(
      email
        ? {
            name: email,
            avatar: ssoUser?.avatar ?? '',
            role: isAdminEmail(email) ? 'Admin (test)' : 'User (demo)',
          }
        : USER_PLACEHOLDER
    );
    setIsLoggedIn(true);
    navigate('/chat', { replace: true });
  }, [navigate]);

  const handleSignOut = useCallback(() => {
    setAuthToken(null);
    setUserEmail(null);
    setUser(USER_PLACEHOLDER);
    setIsLoggedIn(false);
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
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="documents" element={<DocumentManagement />} />
        <Route
          path="audit"
          element={isAdminEmail(user.name) ? <AuditLogs /> : <Navigate to="/dashboard" replace />}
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
