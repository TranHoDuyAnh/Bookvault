'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [sessionUser, setSessionUser] = useState<User | null>();
  const user = sessionUser ?? null;
  const userId = user?.id;
  const queryClient = useQueryClient();

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // The browser session drives UI state. The proxy, API handlers and RLS enforce access.
      setSessionUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const profileQuery = useQuery({
    queryKey: ['auth-profile', userId],
    queryFn: () => userId ? getUserProfile(userId) : null,
    enabled: !!userId,
    retry: false,
  });
  const profile = profileQuery.data ?? null;
  const loading = sessionUser === undefined || (!!userId && profileQuery.isPending);
  const setProfile = useCallback((nextProfile: Profile) => {
    if (userId) queryClient.setQueryData(['auth-profile', userId], nextProfile);
  }, [queryClient, userId]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, profile, setProfile, loading, isAuthenticated: !!user }),
    [user, profile, setProfile, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong <AuthProvider>.');
  return ctx;
}
