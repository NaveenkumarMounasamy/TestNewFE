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

/**
 * App when Azure SSO is not configured: dummy login and local state.
 */
export function AppDummy(): React.ReactElement {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState(USER_PLACEHOLDER);

  const handleLogin = useCallback((ssoUser?: { name: string; avatar: string; role: string }) => {
    setAuthToken('mock-jwt-token');
    setUserEmail(ssoUser?.name ?? null);
    setUser(ssoUser ?? USER_PLACEHOLDER);
    setIsLoggedIn(true);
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
