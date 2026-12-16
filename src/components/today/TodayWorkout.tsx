'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, Play } from 'lucide-react';
import { useOpenWorkout, useRecentWorkouts, useStartWorkout, useWorkoutTemplates } from '@/hooks/useFitness';
import { isoWeekday } from '@/lib/fitness';
import { Button } from '@/components/ui/Button';
import type { WorkoutTemplate } from '@/types/database';

function todayHcmcIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const SLOT_ORDER = { MORNING: 0, ANY: 1, EVENING: 2 } as const;
const SLOT_LABEL = { MORNING: 'Sáng', EVENING: 'Tối', ANY: '' } as const;

/** Scheduled workouts for today. Renders nothing when there is nothing to do or the tables are missing. */
export function TodayWorkout() {
  const router = useRouter();
  const { data: templates = [], isError } = useWorkoutTemplates();
  const { data: open } = useOpenWorkout();
  const { data: recent } = useRecentWorkouts(14);
  const start = useStartWorkout();

  const todayIso = useMemo(() => todayHcmcIso(), []);
  const dow = useMemo(() => {
    const [y, m, d] = todayIso.split('-').map(Number);
    return isoWeekday(new Date(y, m - 1, d));
  }, [todayIso]);

  const doneToday = useMemo(
    () => new Set((recent?.sessions ?? []).filter((s) => s.session_date === todayIso).map((s) => s.template_id)),
    [recent, todayIso]
  );

  const scheduled = useMemo(
    () =>
      templates
        .filter((t) => t.is_active && t.weekdays.includes(dow))
        .sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]),
    [templates, dow]
  );

  if (isError || (!open && scheduled.length === 0)) return null;

  const begin = async (t: WorkoutTemplate) => {
    try {
      const session = await start.mutateAsync(t);
      router.push(`/app/fitness/session/${session.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không bắt đầu được.');
    }
  };

  return (
    <section aria-labelledby="today-workout-title" className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <h2 id="today-workout-title" className="text-base font-semibold text-foreground">
          Tập luyện
        </h2>
        <Link href="/app/fitness" className="text-xs font-medium text-text-muted hover:text-foreground">
          Mở sổ tập
        </Link>
      </div>

      <ul className="mt-2 divide-y divide-border">
        {open && (
          <li className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{open.name}</p>
              <p className="text-xs text-text-muted">Đang tập dở</p>
            </div>
            <Button size="sm" onClick={() => router.push(`/app/fitness/session/${open.id}`)}>
              <Play className="h-3.5 w-3.5" /> Tiếp tục
            </Button>
          </li>
        )}
        {scheduled
          .filter((t) => open?.template_id !== t.id)
          .map((t) => {
            const done = doneToday.has(t.id);
            return (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className={`truncate text-sm font-medium ${done ? 'text-text-muted line-through' : 'text-foreground'}`}>
                    {t.name}
                  </p>
                  <p className="text-xs text-text-muted">
                    {[SLOT_LABEL[t.slot], `${t.items.length} bài`].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {done ? (
                  <span className="flex h-11 items-center gap-1 text-xs font-medium text-success">
                    <Check className="h-4 w-4" /> Đã tập
                  </span>
                ) : (
                  <Button size="sm" onClick={() => begin(t)} disabled={start.isPending || !!open}>
                    <Play className="h-3.5 w-3.5" /> Bắt đầu
                  </Button>
                )}
              </li>
            );
          })}
      </ul>
    </section>
  );
}
