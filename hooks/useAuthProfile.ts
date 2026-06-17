import { useState, useEffect } from 'react';
import { fetchUserProfile, getCachedProfile, type UserProfile } from '../services/authSync';
import { getAuthToken, isMockToken } from '../services/auth';

export interface AuthProfileState {
  profile: UserProfile | null;
  isLoading: boolean;
  isAdmin: boolean;
  isViewer: boolean;
  isAuthenticated: boolean;
}

/**
 * Hook that provides the server-resolved user profile from the backend.
 *
 * Returns the in-memory cached profile immediately if available (no re-fetch).
 * Triggers a lazy fetch only if the cache is empty and a real access token is present.
 *
 * Usage:
 *   const { profile, isAdmin, isLoading } = useAuthProfile();
 */
export function useAuthProfile(): AuthProfileState {
  const [profile, setProfile] = useState<UserProfile | null>(getCachedProfile());
  const [isLoading, setIsLoading] = useState<boolean>(!getCachedProfile() && !isMockToken() && Boolean(getAuthToken()));

  useEffect(() => {
    // No-op: mock token (dev demo mode) or no token at all.
    if (isMockToken() || !getAuthToken()) {
      setIsLoading(false);
      return;
    }

    // Already cached from AppMsal sync — no fetch needed.
    const cached = getCachedProfile();
    if (cached) {
      setProfile(cached);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    fetchUserProfile().then((p) => {
      if (!cancelled) {
        setProfile(p);
        setIsLoading(false);
      }
    }).catch(() => {
      if (!cancelled) setIsLoading(false);
    });

    return () => { cancelled = true; };
  }, []);

  const roles = (profile?.roles ?? '').toLowerCase();

  return {
    profile,
    isLoading,
    // Trust the backend-resolved isAdmin flag (from Azure AD group mapping in C2).
    // Fall back to role string check for safety.
    isAdmin:         profile?.isAdmin ?? roles.includes('admin'),
    isViewer:        roles.includes('viewer'),
    isAuthenticated: !!profile,
  };
}
