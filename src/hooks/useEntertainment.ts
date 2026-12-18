'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getMediaEntries, createMediaEntry, updateMediaEntry, deleteMediaEntry } from '@/services/entertainment';
import { useUser } from './useUser';
import type { MediaEntry } from '@/types/database';

const mediaKey = (userId?: string) => ['media-entries', userId] as const;

export function useMediaEntries() {
  const { user } = useUser();
  return useQuery({
    queryKey: mediaKey(user?.id),
    queryFn: () => (user?.id ? getMediaEntries(user.id) : Promise.resolve([])),
    enabled: !!user?.id,
  });
}

export function useCreateMediaEntry() {
  const queryClient = useQueryClient();
  const { user } = useUser();
  return useMutation({
    mutationFn: async (data: Partial<MediaEntry>) => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      return createMediaEntry({ ...data, user_id: user.id });
    },
    onSuccess: async (entry) => {
      const queryKey = mediaKey(entry.user_id);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<MediaEntry[]>(queryKey, (current) => [entry, ...(current ?? []).filter((item) => item.id !== entry.id)]);
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useUpdateMediaEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<MediaEntry> }) => updateMediaEntry(id, updates),
    onSuccess: async (entry) => {
      const queryKey = mediaKey(entry.user_id);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<MediaEntry[]>(queryKey, (current) => current?.map((item) => item.id === entry.id ? entry : item));
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useDeleteMediaEntry() {
  const queryClient = useQueryClient();
  const { user } = useUser();
  return useMutation({
    mutationFn: (id: string) => deleteMediaEntry(id),
    onSuccess: async (_, id) => {
      const queryKey = mediaKey(user?.id);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<MediaEntry[]>(queryKey, (current) => current?.filter((item) => item.id !== id));
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
