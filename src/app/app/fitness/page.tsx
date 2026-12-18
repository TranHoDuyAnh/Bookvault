'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ChevronRight, Copy, Dumbbell, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import {
  useDeleteWorkoutTemplate,
  useOpenWorkout,
  useRecentWorkouts,
  useSaveWorkoutTemplate,
  useStartWorkout,
  useWorkoutTemplates,
} from '@/hooks/useFitness';
import { WEEKDAY_LABELS, fitnessDate, fitnessWeekDates, formatFitnessDate, formatFitnessTime, summarizeSets } from '@/lib/fitness';
import { WORKOUT_PRESETS } from '@/lib/fitnessPresets';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { WeightCard } from '@/components/fitness/WeightCard';
import { TemplateFormModal, type TemplateDraft } from '@/components/fitness/TemplateFormModal';
import type { WorkoutTemplate } from '@/types/database';

const SLOT_LABEL = { MORNING: 'Sáng', EVENING: 'Tối', ANY: '' } as const;

export default function FitnessPage() {
  const router = useRouter();
  const { data: templates = [], isLoading, isError, refetch } = useWorkoutTemplates();
  const { data: open } = useOpenWorkout();
  const { data: recent, isLoading: historyLoading, isError: historyError, refetch: refetchHistory } = useRecentWorkouts(14);
  const saveTemplate = useSaveWorkoutTemplate();
  const deleteTemplate = useDeleteWorkoutTemplate();
  const startWorkout = useStartWorkout();

  const [editing, setEditing] = useState<{ id?: string; draft: TemplateDraft | null } | null>(null);
  const [deleting, setDeleting] = useState<WorkoutTemplate | null>(null);

  const today = fitnessDate(new Date());
  const week = fitnessWeekDates(today);
  const todayDow = week.indexOf(today) + 1;
  const historyByDate = new Map<string, NonNullable<typeof recent>['sessions']>();
  for (const session of recent?.sessions ?? []) {
    const sessions = historyByDate.get(session.session_date);
    if (sessions) sessions.push(session);
    else historyByDate.set(session.session_date, [session]);
  }
  const weekCount = week.reduce((count, date) => count + (historyByDate.get(date)?.length ?? 0), 0);

  const start = async (template: WorkoutTemplate) => {
    if (open) {
      toast.info('Bạn còn một buổi tập đang dở.');
      router.push(`/app/fitness/session/${open.id}`);
      return;
    }
    try {
      const session = await startWorkout.mutateAsync(template);
      router.push(`/app/fitness/session/${session.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không bắt đầu được.');
    }
  };

  const unusedPresets = WORKOUT_PRESETS.filter((p) => !templates.some((t) => t.name === p.name));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Thể hình"
        description={recent && `${weekCount} buổi đã tập tuần này`}
        actions={
          <Button size="sm" onClick={() => setEditing({ draft: null })}>
            <Plus className="h-3.5 w-3.5" /> Buổi tập mới
          </Button>
        }
      />

      {open && (
        <Link
          href={`/app/fitness/session/${open.id}`}
          className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-primary/30 bg-accent px-4 py-3"
        >
          <span>
            <span className="block text-sm font-semibold text-foreground">Đang tập dở: {open.name}</span>
            <span className="block text-xs text-text-muted">
              {formatFitnessDate(open.session_date)} · {formatFitnessTime(new Date(open.started_at))}
            </span>
          </span>
          <Play className="h-5 w-5 text-primary" aria-hidden="true" />
        </Link>
      )}

      {templates.some((t) => t.is_active && t.weekdays.length > 0) && (
        <section aria-labelledby="schedule-title" className="rounded-xl border border-border bg-card p-4">
          <h2 id="schedule-title" className="mb-2 text-base font-semibold text-foreground">Lịch tập tuần này</h2>
          <ul className="divide-y divide-border">
            {week.map((date, i) => {
              const scheduled = templates.filter((t) => t.is_active && t.weekdays.includes(i + 1));
              return (
                <li key={date} className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
                  <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                    <time dateTime={date} className="font-medium text-foreground">{formatFitnessDate(date)}</time>
                    {date === today && <span className="text-xs font-medium text-primary">Hôm nay</span>}
                  </div>
                  {scheduled.length ? (
                    <ul className="space-y-1 text-sm text-text-secondary">
                      {scheduled.map((t) => {
                        const completed = historyByDate.get(date)?.find((s) => s.template_id === t.id);
                        const inProgress = open?.template_id === t.id && open.session_date === date;
                        return (
                          <li key={t.id} className="flex flex-wrap items-baseline gap-x-2">
                            <Link
                              href={completed || inProgress ? `/app/fitness/session/${completed?.id ?? open?.id}` : `#workout-${t.id}`}
                              className="underline-offset-4 hover:underline"
                            >
                              {t.name}{SLOT_LABEL[t.slot] && ` · ${SLOT_LABEL[t.slot]}`}
                            </Link>
                            {completed && <span className="text-xs font-medium text-success">Đã tập</span>}
                            {!completed && inProgress && <span className="text-xs font-medium text-primary">Đang tập</span>}
                          </li>
                        );
                      })}
                    </ul>
                  ) : <span className="text-xs text-text-muted">Không có lịch tập</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {isError ? (
        <ErrorState
          title="Không tải được buổi tập"
          description="Kiểm tra kết nối rồi thử lại."
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : templates.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-6 w-6 stroke-[1.5]" />}
          title="Chưa có buổi tập nào"
          description="Tạo buổi tập đầu tiên hoặc dùng mẫu dựa trên chương trình của bạn bên dưới."
        />
      ) : (
        <section aria-label="Buổi tập" className="space-y-3">
          {templates.map((t) => {
            const isToday = t.is_active && t.weekdays.includes(todayDow);
            return (
              <article key={t.id} id={`workout-${t.id}`} className="scroll-mt-20 rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-foreground">{t.name}</h3>
                    <p className="text-xs text-text-muted">
                      {t.kind === 'CIRCUIT' ? `${t.rounds} vòng` : 'Tạ'} · {t.items.length} bài
                      {SLOT_LABEL[t.slot] ? ` · ${SLOT_LABEL[t.slot]}` : ''}
                      {t.weekdays.length > 0 && ` · ${t.weekdays.map((d) => WEEKDAY_LABELS[d]).join(' ')}`}
                    </p>
                    {isToday && (
                      <span className="mt-1 inline-block rounded-full bg-success-subtle px-2 py-0.5 text-xs font-medium text-success">
                        Hôm nay
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0">
                    <button
                      type="button"
                      aria-label={`Sửa ${t.name}`}
                      onClick={() => setEditing({ id: t.id, draft: t })}
                      className="flex h-11 w-11 items-center justify-center rounded-md text-text-muted active:bg-accent"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Nhân bản ${t.name}`}
                      onClick={() => setEditing({ draft: { ...t, name: `${t.name} (bản sao)` } })}
                      className="flex h-11 w-11 items-center justify-center rounded-md text-text-muted active:bg-accent"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Xoá ${t.name}`}
                      onClick={() => setDeleting(t)}
                      className="flex h-11 w-11 items-center justify-center rounded-md text-text-muted active:bg-destructive-subtle active:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <Button className="mt-3 w-full" onClick={() => start(t)} disabled={startWorkout.isPending}>
                  <Play className="h-4 w-4" /> Bắt đầu
                </Button>
              </article>
            );
          })}
        </section>
      )}

      {!isError && unusedPresets.length > 0 && (
        <section aria-label="Mẫu gợi ý" className="space-y-2">
          <h2 className="text-sm font-semibold text-text-secondary">Mẫu theo chương trình của bạn</h2>
          {unusedPresets.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setEditing({ draft: p })}
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-dashed border-input px-4 py-3 text-left active:bg-accent"
            >
              <span>
                <span className="block text-sm font-medium text-foreground">{p.name}</span>
                <span className="block text-xs text-text-muted">
                  {p.kind === 'CIRCUIT' ? `${p.rounds} vòng` : 'Tạ'} · {p.items.length} bài · chạm để xem và lưu
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-text-muted" aria-hidden="true" />
            </button>
          ))}
        </section>
      )}

      <WeightCard />

      <section aria-labelledby="history-title" className="rounded-xl border border-border bg-card p-4">
        <h2 id="history-title" className="mb-2 text-base font-semibold text-foreground">
          Lịch sử tập luyện
        </h2>
        {historyLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : historyError ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted" role="alert">
            Không tải được lịch sử tập luyện.
            <Button size="sm" variant="outline" onClick={() => refetchHistory()}>Thử lại</Button>
          </div>
        ) : !recent || historyByDate.size === 0 ? (
          <p className="text-sm text-text-muted">Chưa có buổi nào hoàn thành.</p>
        ) : (
          <div className="divide-y divide-border">
            {Array.from(historyByDate).sort(([a], [b]) => b.localeCompare(a)).map(([date, sessions]) => (
              <section key={date} className="py-2">
                <h3 className="text-sm font-semibold text-foreground">
                  <time dateTime={date}>{formatFitnessDate(date)}</time>
                </h3>
                <ul>
                  {sessions.map((s) => {
                    const sum = summarizeSets(recent.sets.filter((set) => set.session_id === s.id));
                    const minutes = s.finished_at
                      ? Math.max(1, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60_000))
                      : null;
                    return (
                      <li key={s.id}>
                        <Link href={`/app/fitness/session/${s.id}`} className="flex items-center justify-between gap-3 rounded-md py-2 hover:bg-accent">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground">{s.name}</p>
                            <p className="text-xs tabular-nums text-text-muted">
                              <time dateTime={s.started_at}>{formatFitnessTime(new Date(s.started_at))}</time>
                              {minutes !== null && ` · ${minutes} phút`}
                            </p>
                          </div>
                          <p className="ml-auto shrink-0 text-right text-xs tabular-nums text-text-secondary">
                            {sum.totalSets} set
                            {sum.volumeKg > 0 && <span className="block text-text-muted">{sum.volumeKg.toLocaleString('vi-VN')} kg tổng tạ</span>}
                          </p>
                          <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-text-muted" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>

      <TemplateFormModal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        initial={editing?.draft ?? null}
        isEditing={!!editing?.id}
        isSaving={saveTemplate.isPending}
        onSave={async (input) => {
          await saveTemplate.mutateAsync({ id: editing?.id, input });
          toast.success('Đã lưu buổi tập.');
          setEditing(null);
        }}
      />

      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Xoá buổi tập?"
        description={`"${deleting?.name}" sẽ bị xoá. Lịch sử các buổi đã tập vẫn được giữ.`}
        confirmText="Xoá"
        isDestructive
        isLoading={deleteTemplate.isPending}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteTemplate.mutateAsync(deleting.id);
            toast.success('Đã xoá.');
            setDeleting(null);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Không xoá được.');
          }
        }}
      />
    </div>
  );
}
