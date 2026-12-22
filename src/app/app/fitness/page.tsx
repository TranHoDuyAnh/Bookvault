'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Activity, ChevronRight, Copy, Dumbbell, Pencil, Play, Plus, Trash2 } from 'lucide-react';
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
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { WeightCard } from '@/components/fitness/WeightCard';
import { TemplateFormModal, type TemplateDraft } from '@/components/fitness/TemplateFormModal';
import { WorkoutWeek, SLOT_LABEL } from '@/components/fitness/WorkoutWeek';
import { WorkoutHero } from '@/components/fitness/WorkoutHero';
import type { WorkoutTemplate } from '@/types/database';

const SLOT_ORDER = { MORNING: 0, ANY: 1, EVENING: 2 } as const;

export default function FitnessPage() {
  const router = useRouter();
  const { data: templates = [], isLoading, isError, refetch } = useWorkoutTemplates();
  const { data: open, isLoading: openLoading } = useOpenWorkout();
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
  const completedToday = historyByDate.get(today) ?? [];
  const upcoming = templates
    .filter((template) => template.is_active && template.weekdays.includes(todayDow)
      && !completedToday.some((session) => session.template_id === template.id))
    .sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot])[0];

  const start = async (template: WorkoutTemplate) => {
    if (startWorkout.isPending || openLoading) return;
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
    <div className="space-y-4 sm:space-y-5">
      <header className="flex items-center justify-between gap-2">
        <h1 className="app-page-title">Thể hình</h1>
        <Button variant="outline" onClick={() => setEditing({ draft: null })}>
          <Plus aria-hidden="true" className="size-4" /> Buổi tập mới
        </Button>
      </header>

      <WorkoutHero
        today={today}
        open={open}
        upcoming={upcoming}
        completed={completedToday[0]}
        loading={isLoading || historyLoading || openLoading}
        scheduleError={isError}
        starting={startWorkout.isPending || openLoading}
        onStart={start}
      />

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] sm:gap-5">
        <WorkoutWeek
          week={week}
          today={today}
          templates={templates}
          historyByDate={historyByDate}
          open={open}
          historyLoading={historyLoading}
          historyError={historyError}
          scheduleLoading={isLoading}
          scheduleError={isError}
        />
        <WeightCard />
        <section aria-labelledby="history-title" className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-5">
          <h2 id="history-title" className="mb-3 flex items-center gap-2 text-base font-bold text-foreground">
            <Activity aria-hidden="true" className="size-4 text-text-muted" /> Lịch sử tập luyện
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
                <section key={date} className="py-2.5 first:pt-0">
                  <h3 className="text-sm font-semibold text-foreground">
                    <time dateTime={date}>{formatFitnessDate(date)}</time>
                  </h3>
                  <ul>
                    {sessions.map((s) => {
                      // Sessions logged before calories were entered borrow the template's number.
                      const kcal = s.plan?.calories ?? templates.find((t) => t.id === s.template_id)?.calories;
                      const sum = summarizeSets(recent.sets.filter((set) => set.session_id === s.id));
                      const minutes = s.finished_at
                        ? Math.max(1, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60_000))
                        : null;
                      return (
                        <li key={s.id}>
                          <Link href={`/app/fitness/session/${s.id}`} className="flex min-h-12 items-center justify-between gap-2 rounded-lg py-2 hover:bg-accent">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-foreground">{s.name}</p>
                              <p className="text-xs tabular-nums text-text-muted">
                                <time dateTime={s.started_at}>{formatFitnessTime(new Date(s.started_at))}</time>
                                {minutes !== null && ` · ${minutes} phút`}
                                {kcal && ` · ~${kcal} kcal`}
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

        <section id="workout-library" aria-labelledby="workout-library-title" className="min-w-0 scroll-mt-20 rounded-3xl border border-border bg-card p-4 sm:p-5">
          <h2 id="workout-library-title" className="mb-3 flex items-center gap-2 text-base font-bold text-foreground">
            <Dumbbell aria-hidden="true" className="size-4 text-text-muted" /> Buổi tập của bạn
          </h2>
          {isError ? (
            <ErrorState title="Không tải được buổi tập" onRetry={() => refetch()} />
          ) : isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : templates.length === 0 ? (
            <p className="text-sm text-text-muted">Chưa có mẫu đã lưu. Tạo buổi tập mới hoặc chọn một mẫu bên dưới.</p>
          ) : (
            <ul className="divide-y divide-border">
              {templates.map((template) => (
                <li key={template.id} id={`workout-${template.id}`} className="scroll-mt-20 space-y-1 py-2.5 first:pt-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 py-1">
                      <h3 className="break-words text-sm font-semibold text-foreground">{template.name}</h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
                        {[
                          template.kind === 'CIRCUIT' ? `${template.rounds} vòng` : 'Tập tạ',
                          `${template.items.length} bài`,
                          template.calories && `~${template.calories} kcal`,
                          SLOT_LABEL[template.slot],
                          template.weekdays.map((day) => WEEKDAY_LABELS[day]).join(', '),
                        ].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => start(template)} disabled={startWorkout.isPending || openLoading}>
                      <Play aria-hidden="true" className="size-3.5" /> Bắt đầu
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-x-1">
                    <Button size="sm" variant="ghost" aria-label={`Sửa ${template.name}`} onClick={() => setEditing({ id: template.id, draft: template })}>
                      <Pencil aria-hidden="true" className="size-3.5" /> Sửa
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`Nhân bản ${template.name}`} onClick={() => setEditing({ draft: { ...template, name: `${template.name} (bản sao)` } })}>
                      <Copy aria-hidden="true" className="size-3.5" /> Nhân bản
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`Xoá ${template.name}`} onClick={() => setDeleting(template)}>
                      <Trash2 aria-hidden="true" className="size-3.5" /> Xoá
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {!isLoading && !isError && unusedPresets.length > 0 && (
            <div className="mt-3 border-t border-border pt-3">
              <h3 className="mb-2 text-xs font-semibold text-text-muted">Mẫu gợi ý</h3>
              <ul className="space-y-1.5">
                {unusedPresets.map((preset) => (
                  <li key={preset.key}>
                    <button type="button" onClick={() => setEditing({ draft: preset })} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                      <span>
                        <span className="block text-sm font-medium text-foreground">{preset.name}</span>
                        <span className="block text-xs text-text-muted">{preset.items.length} bài · {preset.kind === 'CIRCUIT' ? `${preset.rounds} vòng` : 'Tập tạ'}</span>
                      </span>
                      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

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
