'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CalendarConnection, CalendarEvent } from '@/lib/google-calendar/dates';

interface CalendarData {
  connection: CalendarConnection;
  events?: CalendarEvent[];
}

async function requestCalendar(path: string, init?: RequestInit): Promise<CalendarData> {
  const response = await fetch(`/api/google-calendar${path}`, init);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Hiện chưa tải được Google Calendar.');
  return data;
}

export function useGoogleCalendar(userId: string | undefined, month?: string) {
  return useQuery({
    queryKey: ['google-calendar', userId, month],
    queryFn: ({ signal }) => requestCalendar(month ? `?month=${month}` : '', { signal }),
    enabled: !!userId,
    staleTime: 60_000,
    refetchOnWindowFocus: (query) => query.state.data?.connection === 'disconnected' ? 'always' : true,
    retry: false,
  });
}

export function useDisconnectGoogleCalendar(userId: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => requestCalendar('', { method: 'DELETE' }),
    onSuccess: async () => {
      const queryKey = ['google-calendar', userId];
      await client.cancelQueries({ queryKey });
      client.setQueriesData({ queryKey }, { connection: 'disconnected' });
      await client.invalidateQueries({ queryKey });
    },
  });
}
