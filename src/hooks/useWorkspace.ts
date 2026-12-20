'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { findWorkspaceNotes, getCareerEntries, getWorkspaceCatalog, getWorkspaceNote, runWorkspaceAction, type WorkspaceAction } from '@/services/workspace';
import type { CareerKind, WorkspaceFilters } from '@/types/workspace';

export function useWorkspaceCatalog(userId: string) {
  return useQuery({ queryKey: ['workspace', userId, 'catalog'], queryFn: () => getWorkspaceCatalog(userId), staleTime: 30_000, retry: false });
}

export function useWorkspaceNotes(filters: WorkspaceFilters, enabled = true) {
  const { user } = useUser();
  return useQuery({
    queryKey: ['workspace', user?.id, 'notes', filters], queryFn: () => findWorkspaceNotes(filters),
    enabled: !!user && enabled, retry: false,
  });
}

export function useWorkspaceNote(userId: string, id: string | null) {
  return useQuery({
    queryKey: ['workspace', userId, 'note', id], queryFn: () => id ? getWorkspaceNote(userId, id) : Promise.resolve(null),
    enabled: !!id, retry: false,
  });
}

export function useWorkspaceCareer(userId: string, kind: CareerKind) {
  return useQuery({ queryKey: ['workspace', userId, 'career', kind], queryFn: () => getCareerEntries(userId, kind), retry: false });
}

export function useWorkspaceMutation(userId: string) {
  const { user } = useUser();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: WorkspaceAction) => {
      if (user?.id !== userId) throw new Error('Bạn cần đăng nhập lại.');
      return runWorkspaceAction(userId, action);
    },
    onSettled: (_, __, action) => {
      const kinds = action.type.endsWith('career') ? ['career'] : action.type.endsWith('note') ? ['note', 'notes'] : ['catalog', 'note', 'notes'];
      return queryClient.invalidateQueries({ predicate: ({ queryKey }) =>
        queryKey[0] === 'workspace' && queryKey[1] === userId && kinds.some((kind) => queryKey[2] === kind),
      });
    },
  });
}
