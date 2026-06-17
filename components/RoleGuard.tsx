import React from 'react';
import { Navigate } from 'react-router-dom';
import type { UserProfile } from '../services/authSync';

interface RoleGuardProps {
  /** Roles that are permitted to access this route (e.g. ['Admin']). */
  allowed: string[];
  /** Server-resolved isAdmin flag from AppMsal / useAuthProfile. */
  isAdmin: boolean;
  /** Full server profile — null means profile is still loading. */
  serverProfile: UserProfile | null;
  children: React.ReactNode;
}

/**
 * Route-level role guard.
 *
 * While the server profile is loading (null), renders a loading state to prevent
 * a flash-of-unauthorized or premature redirect.
 *
 * Once resolved:
 *   - If the user has the required role → renders children.
 *   - Otherwise → redirects to /unauthorized.
 *
 * Roles are matched case-insensitively against the server-resolved `roles` string.
 */
export default function RoleGuard({ allowed, isAdmin, serverProfile, children }: RoleGuardProps): React.ReactElement {
  // Profile not yet resolved — show a loading state to avoid premature redirect.
  if (serverProfile === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
        <span className="material-symbols-outlined animate-spin text-3xl text-primary">progress_activity</span>
      </div>
    );
  }

  // Use the backend-resolved isAdmin flag from the profile (set by Azure AD group mapping in C2).
  // Fall back to the prop for components that don't pass a full profile.
  const effectiveIsAdmin = serverProfile.isAdmin ?? isAdmin;
  const userRoles = (serverProfile.roles ?? 'User').toLowerCase();
  const hasAccess = allowed.some((role) => {
    if (role.toLowerCase() === 'admin') return effectiveIsAdmin;
    return userRoles.includes(role.toLowerCase());
  });

  if (!hasAccess) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
}
