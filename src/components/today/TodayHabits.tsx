'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Activity, Check, Coffee } from 'lucide-react';
import { useRhythmHabits, useRhythmLogs, useSetRhythmLogStatus } from '@/hooks/useRhythm';
import { RHYTHM_COLORS, rhythmToday } from '@/lib/rhythm';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { RhythmLogStatus } from '@/types/database';

export function TodayHabits({ bare = false, today = rhythmToday() }: { bare?: boolean; today?: string }) {
  const habitQuery = useRhythmHabits();
  const logQuery = useRhythmLogs();
  const setStatus = useSetRhythmLogStatus();
  const headingId = useId();
  const [expanded, setExpanded] = useState(bare);
  const active = (habitQuery.data ?? []).filter((habit) => habit.is_active);
  const logByHabit = new Map((logQuery.data ?? []).filter((log) => log.log_date === today).map((log) => [log.habit_id, log]));
  const doneCount = active.filter((habit) => logByHabit.get(habit.id)?.status === 'DONE').length;
  const restCount = active.filter((habit) => logByHabit.get(habit.id)?.status === 'REST').length;
  const loading = habitQuery.isLoading || logQuery.isLoading;
  const error = habitQuery.isError || logQuery.isError;

  const toggle = async (habitId: string, status: RhythmLogStatus) => {
    if (setStatus.isPending) return;
    const log = logByHabit.get(habitId);
    if (log?.status === status && log.note) {
      toast.info('Mở Nhịp sống để chỉnh ghi nhận có kèm ghi chú.');
      return;
    }
    try {
      await setStatus.mutateAsync({ habitId, logDate: today, status: log?.status === status ? null : status });
    } catch {
      toast.error('Không cập nhật được thói quen.');
    }
  };

  if (!bare && !loading && !error && active.length === 0) return null;

  return (
    <section id={bare ? undefined : 'today-habits'} aria-labelledby={headingId} className="min-w-0 scroll-mt-20">
      <div className="flex items-center justify-between gap-2">
        <h3 id={headingId} className="flex items-center gap-2 text-sm font-bold text-foreground"><Activity aria-hidden="true" className="size-4 text-text-muted" /> Thói quen</h3>
        <Link href="/app/rhythm" className="shrink-0 text-xs font-medium text-text-muted hover:text-foreground">Nhịp sống</Link>
      </div>
      {loading ? <Skeleton className="mt-2 h-16 w-full" /> : error ? (
        <p role="alert" className="mt-2 text-xs text-text-muted">Không tải được thói quen.{' '}
          <button type="button" onClick={() => { void habitQuery.refetch(); void logQuery.refetch(); }} className="text-primary hover:underline">Thử lại</button>
        </p>
      ) : active.length === 0 ? <p className="mt-2 text-sm text-text-muted">Chưa có thói quen đang theo dõi.</p> : (
        <>
          <p className="mt-2 text-xs tabular-nums text-text-muted">{doneCount} đã làm · {restCount} nghỉ · {active.length - doneCount - restCount} chưa ghi</p>
          <ul className="mt-1 divide-y divide-border">
            {(expanded ? active : active.slice(0, 4)).map((habit) => {
              const status = logByHabit.get(habit.id)?.status;
              const done = status === 'DONE';
              const rest = status === 'REST';
              return (
                <li key={habit.id} className="flex min-w-0 items-center gap-1.5 py-1">
                  <button type="button" aria-pressed={done} aria-label={`${done ? 'Đã làm' : 'Làm xong'} · ${habit.title}`}
                    disabled={setStatus.isPending} onClick={() => toggle(habit.id, 'DONE')}
                    className={cn('flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm font-medium text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring', done && 'bg-success-subtle text-success')}>
                    <span aria-hidden="true" className={cn('grid size-6 shrink-0 place-items-center rounded-full border border-input text-text-muted', done && 'border-transparent text-success')}>
                      <Check className="size-3.5" />
                    </span>
                    <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', RHYTHM_COLORS[habit.color].dot)} />
                    <span className="min-w-0 wrap-break-word">{habit.title}</span>
                  </button>
                  <Button type="button" size="icon" variant={rest ? 'secondary' : 'ghost'} aria-pressed={rest}
                    aria-label={`${rest ? 'Đã nghỉ' : 'Nghỉ'} · ${habit.title}`} title={rest ? 'Đã nghỉ' : 'Nghỉ có chủ đích'}
                    disabled={setStatus.isPending} onClick={() => toggle(habit.id, 'REST')}
                    className={rest ? 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200' : undefined}>
                    <Coffee aria-hidden="true" className="size-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
          {!bare && active.length > 4 && <Button variant="ghost" size="sm" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Thu gọn' : `Xem ${active.length - 4} thói quen khác`}</Button>}
        </>
      )}
    </section>
  );
}
