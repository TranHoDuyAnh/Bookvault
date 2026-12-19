'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { getUserProfile } from '@/services/auth';
import type { Profile } from '@/types/database';

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  setProfile: (profile: Profile) => void;
  loading: boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Loads the Supabase user and profile once and shares them with the whole app.
 * Previously every `useUser()` call created its own listener and refetched the profile.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function applyUser(currentUser: User | null) {
      if (cancelled) return;
      setUser(currentUser);
      if (!currentUser) {
        setProfile(null);
        return;
      }
      try {
        const userProfile = await getUserProfile(currentUser.id);
        if (!cancelled) setProfile(userProfile);
      } catch (err) {
        console.error('Failed to load profile:', err);
      }
    }

    supabase.auth
      .getUser()
      .then(({ data }) => applyUser(data.user))
      .catch((err) => console.error('Failed to load user state:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer to avoid awaiting Supabase calls inside the auth callback.
      setTimeout(() => {
        void applyUser(session?.user ?? null).finally(() => {
          if (!cancelled) setLoading(false);
        });
      }, 0);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, profile, setProfile, loading, isAuthenticated: !!user }),
    [user, profile, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong <AuthProvider>.');
  return ctx;
}
