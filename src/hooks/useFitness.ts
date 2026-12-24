'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createWorkoutTemplate,
  deleteWorkoutSession,
  deleteWorkoutSet,
  deleteWorkoutTemplate,
  finishWorkoutSession,
  getBodyMetrics,
  getExerciseHistory,
  getOpenWorkoutSession,
  getRecentWorkoutSessions,
  getSessionSets,
  getWorkoutSession,
  getWorkoutTemplates,
  recordWeight,
  saveWorkoutSet,
  startWorkoutSession,
  updateWorkoutTemplate,
  type SaveSetInput,
  type TemplateInput,
} from '@/services/fitness';
import { useUser } from './useUser';
import type { WorkoutSet, WorkoutTemplate } from '@/types/database';

export function useWorkoutTemplates() {
  const { user } = useUser();
  return useQuery({
    queryKey: ['workout-templates', user?.id],
    queryFn: () => (user?.id ? getWorkoutTemplates(user.id) : Promise.resolve([])),
    enabled: !!user?.id,
  });
}

export function useSaveWorkoutTemplate() {
  const queryClient = useQueryClient();
  const { user } = useUser();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: TemplateInput }) => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      return id ? updateWorkoutTemplate(id, input) : createWorkoutTemplate(user.id, input);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workout-templates'] }),
  });
}

export function useDeleteWorkoutTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteWorkoutTemplate(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workout-templates'] }),
  });
}

export function useOpenWorkout() {
  const { user } = useUser();
  return useQuery({
    queryKey: ['workout-open', user?.id],
    queryFn: () => (user?.id ? getOpenWorkoutSession(user.id) : Promise.resolve(null)),
    enabled: !!user?.id,
  });
}

export function useRecentWorkouts(limit = 14) {
  const { user } = useUser();
  return useQuery({
    queryKey: ['workout-recent', user?.id, limit],
    queryFn: async () => {
      if (!user?.id) return { sessions: [], sets: [] };
      const sessions = await getRecentWorkoutSessions(user.id, limit);
      const sets = await getSessionSets(sessions.map((s) => s.id));
      return { sessions, sets };
    },
    enabled: !!user?.id,
  });
}

export function useRecentWorkoutSessions(limit = 14) {
  const { user } = useUser();
  const userId = user?.id;
  return useQuery({
    queryKey: ['workout-recent', userId, limit, 'sessions'],
    queryFn: () => userId ? getRecentWorkoutSessions(userId, limit) : Promise.resolve([]),
    enabled: !!userId,
  });
}

export function useStartWorkout() {
  const queryClient = useQueryClient();
  const { user } = useUser();
  return useMutation({
    mutationFn: async (template: WorkoutTemplate) => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      return startWorkoutSession(user.id, template);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workout-open'] }),
  });
}

export function useWorkoutSession(id: string) {
  return useQuery({
    queryKey: ['workout-session', id],
    queryFn: () => getWorkoutSession(id),
    enabled: !!id,
  });
}

export function useWorkoutSessionSets(id: string) {
  return useQuery({
    queryKey: ['workout-session-sets', id],
    queryFn: () => getSessionSets([id]),
    enabled: !!id,
  });
}

export function useExerciseHistory(itemNames: string[], excludeSessionId?: string) {
  const { user } = useUser();
  const key = itemNames.join('|');
  return useQuery<Record<string, WorkoutSet[]>>({
    queryKey: ['exercise-history', user?.id, key, excludeSessionId],
    queryFn: () =>
      user?.id
        ? getExerciseHistory(user.id, itemNames, excludeSessionId)
        : Promise.resolve({} as Record<string, WorkoutSet[]>),
    enabled: !!user?.id && itemNames.length > 0,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSaveSet(sessionId: string) {
  const queryClient = useQueryClient();
  const { user } = useUser();
  return useMutation({
    mutationFn: async (input: Omit<SaveSetInput, 'userId' | 'sessionId'>) => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      return saveWorkoutSet({ ...input, userId: user.id, sessionId });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workout-session-sets', sessionId] }),
  });
}

export function useDeleteSet(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemName, setIndex }: { itemName: string; setIndex: number }) =>
      deleteWorkoutSet(sessionId, itemName, setIndex),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workout-session-sets', sessionId] }),
  });
}

export function useFinishWorkout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string | null }) =>
      finishWorkoutSession(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workout-open'] });
      queryClient.invalidateQueries({ queryKey: ['workout-recent'] });
      queryClient.invalidateQueries({ queryKey: ['workout-session'] });
    },
  });
}

export function useDeleteWorkout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteWorkoutSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workout-open'] });
      queryClient.invalidateQueries({ queryKey: ['workout-recent'] });
    },
  });
}

export function useBodyMetrics() {
  const { user } = useUser();
  return useQuery({
    queryKey: ['body-metrics', user?.id],
    queryFn: () => (user?.id ? getBodyMetrics(user.id) : Promise.resolve([])),
    enabled: !!user?.id,
  });
}

export function useRecordWeight() {
  const queryClient = useQueryClient();
  const { user } = useUser();
  return useMutation({
    mutationFn: async (input: { measuredAt: Date; weightKg: number }) => {
      if (!user) throw new Error('Bạn cần đăng nhập.');
      return recordWeight({ ...input, userId: user.id });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['body-metrics'] }),
  });
}
