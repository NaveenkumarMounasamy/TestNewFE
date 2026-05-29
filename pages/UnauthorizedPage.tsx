import React from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Shown when a user attempts to access a route they don't have permission for.
 * Provides clear actions: go back to dashboard or sign in with a different account.
 */
export default function UnauthorizedPage(): React.ReactElement {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background-light dark:bg-background-dark p-6">
      <div className="w-full max-w-[420px] bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl shadow-primary/5 overflow-hidden">
        <div className="px-8 pt-10 pb-8 flex flex-col items-center text-center">
          {/* Icon */}
          <div className="w-16 h-16 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-3xl text-red-500 dark:text-red-400">
              lock
            </span>
          </div>

          <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
            Access Restricted
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed mb-8">
            You don't have permission to view this page. This area requires elevated privileges.
            Contact your administrator if you believe this is an error.
          </p>

          <div className="w-full space-y-3">
            <button
              type="button"
              onClick={() => navigate('/dashboard', { replace: true })}
              className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white py-3 px-4 rounded-lg font-semibold text-sm transition-all shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">dashboard</span>
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="w-full flex items-center justify-center gap-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-700 dark:text-slate-200 py-3 px-4 rounded-lg font-semibold text-sm transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
              Go Back
            </button>
          </div>
        </div>

        <div className="px-8 py-4 bg-slate-50/50 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 text-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Error 403 — Forbidden &nbsp;·&nbsp;{' '}
            <a className="text-primary font-medium hover:underline" href="#">
              Contact Support
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
