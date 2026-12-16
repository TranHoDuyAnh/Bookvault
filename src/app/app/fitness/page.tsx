'use client';

import React, { useMemo, useState } from 'react';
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
import { WEEKDAY_LABELS, countSessionsThisWeek, isoWeekday, summarizeSets } from '@/lib/fitness';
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
  const { data: recent } = useRecentWorkouts(14);
  const saveTemplate = useSaveWorkoutTemplate();
  const deleteTemplate = useDeleteWorkoutTemplate();
  const startWorkout = useStartWorkout();

  const [editing, setEditing] = useState<{ id?: string; draft: TemplateDraft | null } | null>(null);
  const [deleting, setDeleting] = useState<WorkoutTemplate | null>(null);

  const todayDow = isoWeekday(new Date());
  const weekCount = useMemo(
    () => countSessionsThisWeek((recent?.sessions ?? []).map((s) => s.session_date), new Date()),
    [recent]
  );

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
        description={`${weekCount} buổi tuần này`}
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
            <span className="block text-xs text-text-muted">Chạm để tiếp tục</span>
          </span>
          <Play className="h-5 w-5 text-primary" aria-hidden="true" />
        </Link>
      )}

      {isError ? (
        <ErrorState
          title="Không tải được buổi tập"
          description="Nếu bạn chưa chạy file SQL sổ tập trên Supabase thì cần chạy trước (db/fitness.sql)."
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
            const isToday = t.weekdays.includes(todayDow);
            return (
              <article key={t.id} className="rounded-xl border border-border bg-card p-4">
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
          Lịch sử gần đây
        </h2>
        {!recent || recent.sessions.length === 0 ? (
          <p className="text-sm text-text-muted">Chưa có buổi nào hoàn thành.</p>
        ) : (
          <ul className="divide-y divide-border">
            {recent.sessions.map((s) => {
              const sets = recent.sets.filter((x) => x.session_id === s.id);
              const sum = summarizeSets(sets);
              const mins = s.finished_at
                ? Math.max(1, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000))
                : null;
              const [, mm, dd] = s.session_date.split('-');
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{s.name}</p>
                    <p className="text-xs tabular-nums text-text-muted">
                      {dd}/{mm}
                      {mins !== null && ` · ${mins} phút`}
                    </p>
                  </div>
                  <p className="shrink-0 text-right text-xs tabular-nums text-text-secondary">
                    {sum.totalSets} set
                    {sum.volumeKg > 0 && (
                      <span className="block text-text-muted">{sum.volumeKg.toLocaleString('vi-VN')} kg tổng tạ</span>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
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
