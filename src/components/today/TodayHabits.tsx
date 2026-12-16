'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Check } from 'lucide-react';
import { useRhythmHabits, useRhythmLogs, useSetRhythmLogStatus } from '@/hooks/useRhythm';
import { RHYTHM_COLORS } from '@/lib/rhythm';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils';
import type { RhythmLogStatus } from '@/types/database';

function todayHcmcIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function TodayHabits({ bare = false }: { bare?: boolean }) {
  const { data: habits = [], isLoading: habitsLoading } = useRhythmHabits();
  const { data: logs = [], isLoading: logsLoading } = useRhythmLogs();
  const setStatus = useSetRhythmLogStatus();

  const todayIso = useMemo(() => todayHcmcIso(), []);
  const active = useMemo(() => habits.filter((h) => h.is_active), [habits]);
  const statusByHabit = useMemo(() => {
    const map = new Map<string, RhythmLogStatus>();
    for (const log of logs) if (log.log_date === todayIso) map.set(log.habit_id, log.status);
    return map;
  }, [logs, todayIso]);

  const doneCount = active.filter((h) => statusByHabit.get(h.id) === 'DONE').length;

  const toggle = async (habitId: string) => {
    const current = statusByHabit.get(habitId);
    const next: RhythmLogStatus | null = current === 'DONE' ? null : 'DONE';
    try {
      await setStatus.mutateAsync({ habitId, logDate: todayIso, status: next });
    } catch {
      toast.error('Không cập nhật được thói quen.');
    }
  };

  if (!habitsLoading && active.length === 0) return null;

  return (
    <section
      aria-labelledby="today-habits-title"
      className={cn(!bare && 'rounded-xl border border-border bg-card p-4')}
    >
      <div className="flex items-center justify-between">
        <h2 id="today-habits-title" className="text-base font-semibold text-foreground">
          Thói quen
        </h2>
        <Link href="/app/rhythm" className="text-xs font-medium text-text-muted hover:text-foreground">
          {active.length > 0 ? (
            <span className="tabular-nums">{doneCount}/{active.length} hôm nay</span>
          ) : (
            'Mở'
          )}
        </Link>
      </div>

      {habitsLoading || logsLoading ? (
        <div className="mt-3 flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-24" />
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {active.map((habit) => {
            const status = statusByHabit.get(habit.id);
            const done = status === 'DONE';
            const rest = status === 'REST';
            const color = RHYTHM_COLORS[habit.color];
            return (
              <button
                key={habit.id}
                type="button"
                onClick={() => toggle(habit.id)}
                aria-pressed={done}
                className={cn(
                  'inline-flex h-11 md:h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-medium transition-colors',
                  done
                    ? 'border-transparent bg-success-subtle text-success'
                    : rest
                    ? 'border-dashed border-input text-text-muted'
                    : 'border-border text-foreground hover:bg-accent'
                )}
              >
                {done ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <span className={cn('h-2 w-2 rounded-full', color.dot)} aria-hidden="true" />
                )}
                {habit.title}
                {rest && <span className="text-xs">(nghỉ)</span>}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
