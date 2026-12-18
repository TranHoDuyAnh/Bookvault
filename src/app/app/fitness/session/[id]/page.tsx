'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, Check, Minus, Plus, Trash2 } from 'lucide-react';
import {
  useDeleteSet,
  useDeleteWorkout,
  useExerciseHistory,
  useFinishWorkout,
  useSaveSet,
  useWorkoutSession,
  useWorkoutSessionSets,
} from '@/hooks/useFitness';
import { lastSessionSets } from '@/services/fitness';
import {
  formatFitnessDate,
  formatFitnessTime,
  formatSeconds,
  formatTarget,
  isPersonalRecord,
  isTimed,
  suggestNext,
  summarizeSets,
} from '@/lib/fitness';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { cn } from '@/lib/utils';
import type { WorkoutItem, WorkoutSet } from '@/types/database';

interface Draft {
  weight: string;
  reps: string;
}

const keyOf = (name: string, index: number) => `${name}#${index}`;

const toNumber = (v: string): number | null => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** Keeps the screen on while a workout is open (re-acquired when the tab becomes visible). */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void next.release();
          return;
        }
        lock = next;
      } catch {
        // Not supported or denied: the workout still works.
      }
    };

    void acquire();
    const onVisible = () => void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, []);
}

function Stepper({
  label,
  value,
  onChange,
  step,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  step: number;
  inputMode: 'numeric' | 'decimal';
}) {
  const bump = (dir: 1 | -1) => {
    const current = toNumber(value) ?? 0;
    const next = Math.max(0, Math.round((current + dir * step) * 100) / 100);
    onChange(String(next));
  };

  return (
    <div className="flex items-center rounded-md border border-input bg-card">
      <button
        type="button"
        aria-label={`Giảm ${label}`}
        onClick={() => bump(-1)}
        className="flex h-11 w-9 shrink-0 items-center justify-center text-text-muted active:bg-accent"
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        aria-label={label}
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(inputMode === 'numeric' ? /\D/g : /[^\d.,]/g, ''))}
        className="h-11 w-full min-w-0 bg-transparent text-center text-base font-medium tabular-nums text-foreground"
      />
      <button
        type="button"
        aria-label={`Tăng ${label}`}
        onClick={() => bump(1)}
        className="flex h-11 w-9 shrink-0 items-center justify-center text-text-muted active:bg-accent"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function WorkoutSessionPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();

  const { data: session, isLoading, isError, refetch } = useWorkoutSession(id);
  const { data: savedSets = [] } = useWorkoutSessionSets(id);
  const itemNames = useMemo(() => (session?.plan.items ?? []).map((i) => i.name), [session]);
  const { data: history = {} } = useExerciseHistory(itemNames, id);

  const saveSet = useSaveSet(id);
  const deleteSet = useDeleteSet(id);
  const finish = useFinishWorkout();
  const discard = useDeleteWorkout();

  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [now, setNow] = useState(0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useWakeLock();

  // Single ticking clock for the elapsed time and the rest countdown.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, []);

  const savedByKey = useMemo(() => {
    const map = new Map<string, WorkoutSet>();
    for (const s of savedSets) map.set(keyOf(s.item_name, s.set_index), s);
    return map;
  }, [savedSets]);

  const getDraft = useCallback(
    (item: WorkoutItem, setIndex: number): Draft => {
      const key = keyOf(item.name, setIndex);
      const edited = drafts[key];
      if (edited) return edited;

      const saved = savedByKey.get(key);
      if (saved) {
        return {
          weight: saved.weight_kg !== null ? String(saved.weight_kg) : '',
          reps: String(isTimed(item) ? (saved.seconds ?? '') : (saved.reps ?? '')),
        };
      }

      const last = lastSessionSets(history[item.name]);
      const hint = suggestNext(item, last);
      const lastWeight = last.find((s) => s.weight_kg !== null)?.weight_kg ?? null;
      const weight = lastWeight ?? item.weightKg;
      const reps = isTimed(item) ? item.seconds : hint.repsForSet(setIndex);
      return {
        weight: weight !== null && weight !== undefined ? String(weight) : '',
        reps: reps !== null && reps !== undefined ? String(reps) : '',
      };
    },
    [drafts, savedByKey, history]
  );

  const setDraft = (item: WorkoutItem, setIndex: number, change: Partial<Draft>) => {
    const key = keyOf(item.name, setIndex);
    setDrafts((prev) => ({ ...prev, [key]: { ...getDraft(item, setIndex), ...change } }));
  };

  const toggleSet = async (item: WorkoutItem, setIndex: number) => {
    const key = keyOf(item.name, setIndex);
    const saved = savedByKey.get(key);

    try {
      if (saved) {
        await deleteSet.mutateAsync({ itemName: item.name, setIndex });
        return;
      }

      const draft = getDraft(item, setIndex);
      const timed = isTimed(item);
      const value = toNumber(draft.reps);
      if (value === null || value <= 0) {
        toast.error(timed ? 'Nhập số giây.' : 'Nhập số lần.');
        return;
      }
      const weight = toNumber(draft.weight);

      const candidate = {
        reps: timed ? null : Math.round(value),
        seconds: timed ? Math.round(value) : null,
        weight_kg: weight,
      };

      await saveSet.mutateAsync({
        itemName: item.name,
        setIndex,
        reps: candidate.reps,
        seconds: candidate.seconds,
        weightKg: candidate.weight_kg,
      });

      if (isPersonalRecord(history[item.name] ?? [], candidate)) {
        toast.success(`Kỷ lục mới ở ${item.name}!`);
      }
      if (item.restSeconds > 0) {
        setRest({ endsAt: Date.now() + item.restSeconds * 1000, total: item.restSeconds });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không lưu được set.');
    }
  };

  const finishWorkout = async () => {
    try {
      await finish.mutateAsync({ id });
      const sum = summarizeSets(savedSets);
      toast.success(`Xong buổi tập: ${sum.totalSets} set${sum.volumeKg ? `, ${sum.volumeKg.toLocaleString('vi-VN')} kg tổng tạ` : ''}.`);
      router.push('/app/fitness');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không kết thúc được.');
    }
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError || !session) {
    return <ErrorState title="Không mở được buổi tập" onRetry={() => refetch()} />;
  }

  const plan = session.plan;
  const finished = !!session.finished_at;
  const isCircuit = plan.kind === 'CIRCUIT';
  const totalPlanned = isCircuit
    ? plan.items.length * plan.rounds
    : plan.items.reduce((sum, i) => sum + i.sets, 0);
  const progress = totalPlanned > 0 ? Math.min(100, Math.round((savedSets.length / totalPlanned) * 100)) : 0;
  const elapsed = now > 0 ? Math.max(0, Math.floor((now - Date.parse(session.started_at)) / 1000)) : 0;
  const restLeft = rest && now > 0 ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  const restActive = !!rest && restLeft > 0;

  const renderSetRow = (item: WorkoutItem, setIndex: number, label: string) => {
    const key = keyOf(item.name, setIndex);
    const done = savedByKey.has(key);
    const draft = getDraft(item, setIndex);
    const timed = isTimed(item);
    const showWeight = !isCircuit || (item.weightKg !== null && item.weightKg > 0);

    return (
      <div key={key} className={cn('flex items-center gap-2', done && 'opacity-70')}>
        <span className="w-12 shrink-0 text-xs font-medium text-text-muted">{label}</span>
        <div className={cn('grid min-w-0 flex-1 gap-2', showWeight ? 'grid-cols-2' : 'grid-cols-1')}>
          {showWeight && (
            <Stepper
              label={`Tạ ${item.name} (kg)`}
              value={draft.weight}
              onChange={(v) => setDraft(item, setIndex, { weight: v })}
              step={0.5}
              inputMode="decimal"
            />
          )}
          <Stepper
            label={timed ? `Giây ${item.name}` : `Số lần ${item.name}`}
            value={draft.reps}
            onChange={(v) => setDraft(item, setIndex, { reps: v })}
            step={timed ? 5 : 1}
            inputMode="numeric"
          />
        </div>
        <button
          type="button"
          onClick={() => toggleSet(item, setIndex)}
          disabled={finished}
          aria-pressed={done}
          aria-label={done ? `Bỏ đánh dấu ${label}` : `Hoàn thành ${label}`}
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors',
            done ? 'border-transparent bg-success text-white' : 'border-input text-text-muted active:bg-accent'
          )}
        >
          <Check className="h-5 w-5" />
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-28">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/app/fitness"
          className="flex h-11 items-center gap-1.5 rounded-md pr-3 text-sm text-text-secondary active:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" /> Thể hình
        </Link>
        <p className="text-sm font-medium tabular-nums text-text-secondary" aria-label="Thời gian đã tập">
          {finished ? 'Đã hoàn thành' : formatSeconds(elapsed)}
        </p>
      </div>

      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{session.name}</h1>
        <p className="text-sm text-text-muted">
          <time dateTime={session.session_date}>{formatFitnessDate(session.session_date)}</time>
          {' · '}
          <time dateTime={session.started_at}>{formatFitnessTime(new Date(session.started_at))}</time>
        </p>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label="Tiến độ buổi tập"
          className="h-2 overflow-hidden rounded-full bg-secondary"
        >
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
        </div>
        <p className="text-xs text-text-muted tabular-nums">
          {savedSets.length}/{totalPlanned} {isCircuit ? 'lượt' : 'set'}
        </p>
        {plan.notes && <p className="rounded-lg bg-secondary p-3 text-sm text-text-secondary">{plan.notes}</p>}
      </header>

      {isCircuit
        ? Array.from({ length: plan.rounds }, (_, r) => r + 1).map((round) => (
            <section key={round} aria-label={`Vòng ${round}`} className="space-y-3 rounded-xl border border-border bg-card p-4">
              <h2 className="text-base font-semibold text-foreground">Vòng {round}</h2>
              {plan.items.map((item) => {
                const last = lastSessionSets(history[item.name]);
                const hint = round === 1 ? suggestNext(item, last).message : null;
                return (
                  <div key={item.name} className="space-y-1.5">
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {item.name} <span className="font-normal text-text-muted">· {formatTarget(item, 'CIRCUIT')}</span>
                      </p>
                      {item.notes && <p className="text-xs text-text-muted">{item.notes}</p>}
                      {hint && last.length > 0 && <p className="text-xs text-text-muted">{hint}</p>}
                    </div>
                    {renderSetRow(item, round, `V${round}`)}
                  </div>
                );
              })}
            </section>
          ))
        : plan.items.map((item) => {
            const last = lastSessionSets(history[item.name]);
            const hint = suggestNext(item, last);
            return (
              <section key={item.name} aria-label={item.name} className="space-y-3 rounded-xl border border-border bg-card p-4">
                <div>
                  <h2 className="text-base font-semibold text-foreground">{item.name}</h2>
                  <p className="text-xs text-text-muted">
                    {formatTarget(item, 'STRENGTH')}
                    {item.notes ? ` · ${item.notes}` : ''}
                    {item.restSeconds ? ` · nghỉ ${item.restSeconds}s` : ''}
                  </p>
                  <p className={cn('mt-1 text-xs', hint.readyToProgress ? 'font-medium text-primary' : 'text-text-muted')}>
                    {hint.message}
                  </p>
                </div>
                {Array.from({ length: item.sets }, (_, i) => i + 1).map((n) => renderSetRow(item, n, `Set ${n}`))}
              </section>
            );
          })}

      {!finished && (
        <div className="space-y-2 pt-2">
          <Button className="w-full" size="lg" onClick={finishWorkout} disabled={finish.isPending || savedSets.length === 0}>
            Kết thúc buổi tập
          </Button>
          <Button variant="ghost" className="w-full text-destructive" onClick={() => setConfirmDiscard(true)}>
            <Trash2 className="h-4 w-4" /> Bỏ buổi này
          </Button>
        </div>
      )}

      {restActive && rest && (
        <div
          role="timer"
          aria-live="off"
          className="fixed inset-x-0 z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-lg"
          style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs text-text-muted">Nghỉ giữa set</p>
            <p className="text-2xl font-semibold tabular-nums text-foreground">{formatSeconds(restLeft)}</p>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full bg-primary transition-[width]"
                style={{ width: `${Math.round((restLeft / rest.total) * 100)}%` }}
              />
            </div>
          </div>
          <Button variant="outline" onClick={() => setRest({ ...rest, endsAt: rest.endsAt + 30_000, total: rest.total + 30 })}>
            +30s
          </Button>
          <Button variant="outline" onClick={() => setRest(null)}>
            Bỏ qua
          </Button>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Bỏ buổi tập này?"
        description="Các set đã ghi trong buổi này sẽ bị xoá và không thể khôi phục."
        confirmText="Bỏ buổi"
        isDestructive
        isLoading={discard.isPending}
        onConfirm={async () => {
          try {
            await discard.mutateAsync(id);
            router.push('/app/fitness');
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Không xoá được.');
          }
        }}
      />
    </div>
  );
}
