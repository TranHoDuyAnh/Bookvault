'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, Dumbbell, Play } from 'lucide-react';
import { useStartWorkout } from '@/hooks/useFitness';
import { formatFitnessTime } from '@/lib/fitness';
import { TODAY_WORKOUT_SLOTS, type todayWorkoutPlan } from '@/lib/today';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import type { WorkoutSession, WorkoutTemplate } from '@/types/database';

export function TodayWorkout({
  plan, open, loading, unavailable,
}: {
  plan: ReturnType<typeof todayWorkoutPlan>;
  open?: WorkoutSession | null;
  loading: boolean;
  unavailable: boolean;
}) {
  const router = useRouter();
  const start = useStartWorkout();

  if (!loading && !open && plan.scheduled.length === 0 && plan.finished.length === 0) return null;

  const begin = async (template: WorkoutTemplate) => {
    if (loading || unavailable || start.isPending || open) return;
    try {
      const session = await start.mutateAsync(template);
      router.push(`/app/fitness/session/${session.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không bắt đầu được buổi tập.');
    }
  };

  const unscheduled = plan.finished.filter((session) => !plan.scheduled.some(({ completed }) => completed?.id === session.id));

  return (
    <section id="today-workout" aria-labelledby="today-workout-title" className="min-w-0 scroll-mt-20">
      <div className="flex items-center justify-between gap-2">
        <h3 id="today-workout-title" className="flex items-center gap-2 text-sm font-bold text-foreground"><Dumbbell aria-hidden="true" className="size-4 text-text-muted" /> Tập luyện</h3>
        <Link href="/app/fitness" className="shrink-0 text-xs font-medium text-text-muted hover:text-foreground">Sổ tập</Link>
      </div>
      {loading && !open ? <Skeleton className="mt-2 h-14 w-full" /> : (
        <ul className="mt-2 divide-y divide-border">
          {open && (
            <li className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-accent p-2.5">
              <div className="min-w-0">
                <p className="wrap-break-word text-sm font-semibold text-foreground">{open.name}</p>
                <p className="text-xs text-text-muted">Đang tập dở · {formatFitnessTime(new Date(open.started_at))}</p>
              </div>
              <Link href={`/app/fitness/session/${open.id}`} className={buttonVariants({ size: 'sm', className: 'shrink-0' })}>Tiếp tục</Link>
            </li>
          )}
          {plan.scheduled.filter(({ template }) => open?.template_id !== template.id).map(({ template, completed }) => (
            <li key={template.id} className="flex min-w-0 items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="wrap-break-word text-sm font-medium text-foreground">{template.name}</p>
                <p className="text-xs text-text-muted">{[TODAY_WORKOUT_SLOTS[template.slot], `${template.items.length} bài`].filter(Boolean).join(' · ')}</p>
              </div>
              {completed ? (
                <Link href={`/app/fitness/session/${completed.id}`} className="inline-flex min-h-10 shrink-0 items-center gap-1 text-xs font-semibold text-success hover:underline"><Check aria-hidden="true" className="size-4" /> Đã tập</Link>
              ) : (
                <Button size="sm" variant="outline" className="shrink-0" onClick={() => begin(template)} disabled={unavailable || start.isPending || !!open}><Play aria-hidden="true" className="size-3.5" /> Bắt đầu</Button>
              )}
            </li>
          ))}
          {unscheduled.map((session) => (
            <li key={session.id} className="py-2">
              <Link href={`/app/fitness/session/${session.id}`} className="flex min-h-10 items-center justify-between gap-2 text-sm font-medium hover:underline">
                <span className="min-w-0 wrap-break-word">{session.name}</span>
                <span className="shrink-0 text-xs font-semibold text-success">Đã tập</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {unavailable && <p className="mt-2 text-xs text-text-muted">Chưa kiểm tra được trạng thái buổi tập. <Link href="/app/fitness" className="text-primary hover:underline">Mở sổ tập</Link></p>}
    </section>
  );
}
