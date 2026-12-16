'use client';

import { useAuth } from '@/contexts/AuthContext';

/** Reads the shared auth state from AuthProvider. */
export function useUser() {
  return useAuth();
}
