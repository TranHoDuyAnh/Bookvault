'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  completeMaintenanceItem,
  createMaintenanceCategory,
  createMaintenanceItem,
  createMaintenanceItemsBulk,
  deleteMaintenanceItem,
  getMaintenanceItems,
  getMaintenanceCategories,
  getMaintenanceLogs,
  snoozeMaintenanceItem,
  undoCompleteMaintenanceItem,
  updateMaintenanceItem,
  type CompleteMaintenanceInput,
  type CreateMaintenanceItemInput,
} from '@/services/maintenance';
import { useUser } from './useUser';
import type { CustomMaintenanceCategory, MaintenanceItem } from '@/types/database';

export function useMaintenanceCategories() {
  const { user } = useUser();
  const userId = user?.id;
  return useQuery({
    queryKey: ['maintenance-categories', userId],
    queryFn: () => userId ? getMaintenanceCategories(userId) : Promise.resolve([]),
    enabled: !!userId,
    retry: false,
  });
}

export function useCreateMaintenanceCategory() {
  const { user } = useUser();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, name }: { userId: string; name: string }) => {
      if (user?.id !== userId) throw new Error('Bạn cần đăng nhập lại.');
      return createMaintenanceCategory(userId, name);
    },
    onSuccess: async (category, { userId }) => {
      const key = ['maintenance-categories', userId];
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<CustomMaintenanceCategory[]>(key, (rows = []) =>
        [...rows.filter(({ id }) => id !== category.id), category],
      );
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export function useMaintenanceItems() {
  const { user } = useUser();
  return useQuery({
    queryKey: ['maintenance-items', user?.id],
    queryFn: () =>
      user?.id ? getMaintenanceItems(user.id) : Promise.resolve([]),
    enabled: !!user?.id,
  });
}

export function useMaintenanceLogs(itemId?: string) {
  const { user } = useUser();
  return useQuery({
    queryKey: ['maintenance-logs', user?.id, itemId ?? 'all'],
    queryFn: () =>
      user?.id ? getMaintenanceLogs(user.id, itemId) : Promise.resolve([]),
    enabled: !!user?.id,
  });
}

export function useCreateMaintenanceItem() {
  const queryClient = useQueryClient();
  const { user } = useUser();
  return useMutation({
    mutationFn: async (
      data: Omit<CreateMaintenanceItemInput, 'user_id'>
    ) => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      return createMaintenanceItem({ ...data, user_id: user.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-items'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useCreateMaintenanceItemsBulk() {
  const queryClient = useQueryClient();
  const { user } = useUser();
  return useMutation({
    mutationFn: async (
      items: Omit<CreateMaintenanceItemInput, 'user_id'>[]
    ) => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      return createMaintenanceItemsBulk(
        items.map((item) => ({ ...item, user_id: user.id }))
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-items'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useUpdateMaintenanceItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      updates,
      expectedUpdatedAt,
    }: {
      id: string;
      updates: Partial<MaintenanceItem>;
      expectedUpdatedAt?: string;
    }) => updateMaintenanceItem(id, updates, expectedUpdatedAt),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['maintenance-items'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    ]),
  });
}

export function useDeleteMaintenanceItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => deleteMaintenanceItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-items'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-logs'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useCompleteMaintenanceItem() {
  const queryClient = useQueryClient();
  const { user } = useUser();
  return useMutation({
    mutationFn: async (
      input: Omit<CompleteMaintenanceInput, 'userId'>
    ) => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      return completeMaintenanceItem({ ...input, userId: user.id });
    },
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['maintenance-items'] }),
      queryClient.invalidateQueries({ queryKey: ['maintenance-logs'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    ]),
  });
}

export function useSnoozeMaintenanceItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, days, fromDate }: { id: string; days: number; fromDate?: string }) =>
      snoozeMaintenanceItem(id, days, fromDate),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['maintenance-items'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    ]),
  });
}

export function useUndoCompleteMaintenance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: { before: MaintenanceItem; logId: string }) =>
      undoCompleteMaintenanceItem(params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-items'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-logs'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}
