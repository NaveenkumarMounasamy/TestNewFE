
import React, { useState } from 'react';
import type { IPublicClientApplication } from '@azure/msal-browser';
import { InteractionStatus } from '@azure/msal-browser';
import { ADMIN_TEST_EMAIL, DEMO_LOGIN_EMAIL } from '../constants/auth';
import { Icons } from '../constants';
import { LOGIN_SCOPES } from '../services/authConfig';

interface LoginPageProps {
  onLogin: (user?: { name: string; avatar: string; role: string }) => void;
  useMsal?: boolean;
  instance?: IPublicClientApplication | null;
  inProgress?: InteractionStatus;
}

const SSO_DELAY_MS = 1200;

const LoginPage: React.FC<LoginPageProps> = ({ onLogin, useMsal = false, instance = null, inProgress = InteractionStatus.None }) => {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');

  const validateEmail = (value: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  };

  const handleSignIn = () => {
    if (useMsal && instance) {
      setIsSigningIn(true);
      instance.loginRedirect({ scopes: LOGIN_SCOPES }).catch(() => {
        setIsSigningIn(false);
      });
      return;
    }
    if (isSigningIn) return;
    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    setEmailError('');
    setIsSigningIn(true);
    setTimeout(() => {
      onLogin({ name: email.trim(), avatar: '', role: 'SSO (demo)' });
    }, SSO_DELAY_MS);
  };

  const loading = useMsal ? (isSigningIn || inProgress !== InteractionStatus.None) : isSigningIn;

  return (
    <div className="min-h-screen relative flex flex-col items-center justify-center p-6 bg-background-light dark:bg-background-dark overflow-hidden">
      <div className="fixed inset-0 z-0 bg-pattern pointer-events-none"></div>
      <div className="fixed top-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/5 blur-[120px] rounded-full pointer-events-none"></div>
      <div className="fixed bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 blur-[120px] rounded-full pointer-events-none"></div>

      <div className="relative z-10 w-full max-w-[440px] bg-white dark:bg-slate-900 shadow-2xl shadow-primary/5 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-8 pt-10 pb-12 flex flex-col items-center">
          <div className="flex items-center gap-2.5 mb-8">
            <div className="size-10 bg-primary rounded-lg flex items-center justify-center text-white">
              <Icons.AthenIQ />
            </div>
            <span className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">AthenIQ</span>
          </div>

          <div className="text-center mb-10">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Welcome back</h1>
            <p className="text-slate-500 dark:text-slate-400">Sign in to access your document intelligence platform.</p>
          </div>

          <div className="w-full space-y-4">
            {useMsal ? (
              /* MSAL path: Microsoft redirect button */
              <button
                type="button"
                onClick={handleSignIn}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-primary/50 hover:bg-slate-50 dark:hover:bg-slate-700/50 py-3.5 px-4 rounded-lg transition-all shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-[24px] text-slate-500">progress_activity</span>
                    <span className="text-slate-600 dark:text-slate-300 font-semibold">Redirecting to Microsoft...</span>
                  </>
                ) : (
                  <>
                    <Icons.Microsoft />
                    <span className="text-slate-700 dark:text-slate-200 font-semibold">Sign in with Microsoft</span>
                  </>
                )}
              </button>
            ) : (
              /* Dummy path: email input + plain sign-in button */
              <>
                <div className="w-full">
                  <label htmlFor="email" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setEmailError(''); }}
                    onKeyDown={(e) => e.key === 'Enter' && handleSignIn()}
                    placeholder={DEMO_LOGIN_EMAIL}
                    disabled={loading}
                    className="w-full px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                  {emailError && (
                    <p className="mt-1.5 text-xs text-red-500 dark:text-red-400">{emailError}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={loading || !email.trim()}
                  className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white py-3.5 px-4 rounded-lg font-semibold transition-all shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign in</span>
                  )}
                </button>
              </>
            )}
          </div>

          {!useMsal && (
            <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Admin: <span className="font-semibold text-primary">{ADMIN_TEST_EMAIL}</span>
              {' · '}User: <span className="font-semibold text-primary">{DEMO_LOGIN_EMAIL}</span>
            </p>
          )}

          <div className="mt-10 flex items-center gap-2 px-4 py-2 bg-slate-50 dark:bg-slate-800/50 rounded-full border border-slate-100 dark:border-slate-800">
            <span className="material-symbols-outlined text-[16px] text-slate-400 dark:text-slate-500">lock</span>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">Secure Enterprise-Grade Authentication</span>
          </div>
        </div>

        <div className="px-8 py-5 bg-slate-50/50 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 text-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Need help? <a className="text-primary font-medium hover:underline" href="#">Contact Support</a>
          </p>
        </div>
      </div>

      <div className="mt-8 flex items-center gap-6 text-sm text-slate-500 dark:text-slate-500">
        <a className="hover:text-slate-900 dark:hover:text-slate-300 transition-colors" href="#">Privacy Policy</a>
        <span className="size-1 bg-slate-300 dark:bg-slate-700 rounded-full"></span>
        <a className="hover:text-slate-900 dark:hover:text-slate-300 transition-colors" href="#">Terms of Service</a>
        <span className="size-1 bg-slate-300 dark:bg-slate-700 rounded-full"></span>
        <a className="hover:text-slate-900 dark:hover:text-slate-300 transition-colors" href="#">Compliance</a>
      </div>
    </div>
  );
};

export default LoginPage;
