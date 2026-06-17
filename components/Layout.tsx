import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Page } from '../types';
import { Toaster } from './Toaster';

interface LayoutProps {
  user?: { name: string; avatar: string; role: string };
  isAdmin?: boolean;
  onSignOut?: () => void;
}

const ALL_NAV_ITEMS: { id: Page; label: string; icon: string; adminOnly?: boolean }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', adminOnly: true },
  { id: 'chat', label: 'Chat', icon: 'deployed_code' },
  { id: 'users', label: 'Users', icon: 'group', adminOnly: true },
  { id: 'documents', label: 'Documents', icon: 'description', adminOnly: true },
  { id: 'audit', label: 'Audit', icon: 'history', adminOnly: true },
  { id: 'operations', label: 'Operations', icon: 'settings', adminOnly: true },
];

function Layout({ user, isAdmin = false, onSignOut }: LayoutProps): React.ReactElement {
  const navItems = ALL_NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const validPaths = new Set(navItems.map((item) => item.id));
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const defaultPage: Page = isAdmin ? 'dashboard' : 'chat';
  const path = location.pathname.replace(/^\//, '') || defaultPage;
  const currentPage: Page = (validPaths.has(path as Page) ? path : defaultPage) as Page;

  const goTo = (page: Page) => {
    navigate(`/${page}`);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background-dark">
      <Toaster />
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/95 dark:bg-background-dark/95 backdrop-blur-sm border-b border-slate-100 dark:border-slate-800">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4 sm:gap-10">
            <button
              type="button"
              className="flex items-center gap-2 cursor-pointer text-left"
              onClick={() => goTo(defaultPage)}
            >
              <img
                src="/atheniq-logo.png"
                alt="AthenIQ logo"
                className="h-8 w-auto"
              />
            </button>

            {/* Desktop Nav */}
            <nav className="hidden md:flex items-center gap-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/${item.id}`)}
                  className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
                    currentPage === item.id
                      ? 'bg-[#E9E4F5] text-primary'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-6">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-[#F0FDF4] dark:bg-green-900/20 border border-green-100 dark:border-green-800 rounded-full">
              <span className="material-symbols-outlined text-[#16A34A] dark:text-green-400" style={{ fontSize: '16px', fontVariationSettings: "'FILL' 1" }}>verified_user</span>
              <span className="text-[10px] sm:text-[11px] font-bold text-[#16A34A] dark:text-green-400 uppercase tracking-wider">Secure</span>
            </div>

            {onSignOut && (
              <button
                type="button"
                onClick={() => onSignOut()}
                className="hidden sm:inline-flex text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#240A6B] dark:hover:text-white px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Sign out
              </button>
            )}

            <button
              type="button"
              className="md:hidden p-2 text-slate-500"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              <span className="material-symbols-outlined">{isMobileMenuOpen ? 'close' : 'menu'}</span>
            </button>
            <div className="hidden sm:flex h-9 w-9 rounded-full bg-[#240A6B] dark:bg-slate-700 overflow-hidden border border-slate-200 dark:border-slate-700 cursor-pointer items-center justify-center text-white font-bold">
  {user?.name
    ? user.name
        .split(' ') // Split the name into parts
        .map((part) => part[0]) // Take the first letter of each part
        .slice(0, 2) // Limit to 2 initials
        .join('') // Join the initials
        .toUpperCase() // Convert to uppercase
    : 'U'} {/* Default to 'U' if no name is provided */}
</div>
          </div>
        </div>

        {/* Mobile Nav Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-100 p-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => goTo(item.id)}
                className={`w-full text-left px-4 py-3 text-sm font-semibold rounded-lg transition-all ${
                  currentPage === item.id ? 'bg-[#E9E4F5] text-primary' : 'text-slate-500'
                }`}
              >
                {item.label}
              </button>
            ))}
            {onSignOut && (
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  setIsMobileMenuOpen(false);
                }}
                className="w-full text-left px-4 py-3 text-sm font-semibold rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                Sign out
              </button>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 pt-16 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;

