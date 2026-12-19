'use client';

import { QuickEntry } from '@/components/layout/QuickEntry';

import { useState } from 'react';
import { CalendarDays, Check, Coffee, Pause, Plus, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import {
  RHYTHM_HISTORY_DAYS, RHYTHM_TEMPLATES, rhythmDateLabel, rhythmToday,
  rhythmWeekDates, shiftRhythmDate, summarizeRhythmWeek,
} from '@/lib/rhythm';
import {
  useCreateRhythmHabit, useCreateRhythmHabitsBulk, useDeleteRhythmHabit, useRhythmHabits,
  useRhythmLogs, useSetRhythmLogStatus, useUpdateRhythmHabit,
} from '@/hooks/useRhythm';
import { useUser } from '@/hooks/useUser';
import type { RhythmColor, RhythmHabit, RhythmLogStatus } from '@/types/database';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { GithubHeatmap } from '@/components/rhythm/GithubHeatmap';
import { RhythmHabitModal } from '@/components/rhythm/RhythmHabitModal';
import { RhythmJournal } from '@/components/rhythm/RhythmJournal';
import { RhythmLogModal } from '@/components/rhythm/RhythmLogModal';
import { RhythmWeekProgress } from '@/components/rhythm/RhythmWeekProgress';

export default function RhythmPage() {
  const { loading: authLoading } = useUser();
  const habitQuery = useRhythmHabits();
  const logQuery = useRhythmLogs();
  const habits = habitQuery.data ?? [];
  const logs = logQuery.data ?? [];
  const create = useCreateRhythmHabit();
  const bulk = useCreateRhythmHabitsBulk();
  const update = useUpdateRhythmHabit();
  const remove = useDeleteRhythmHabit();
  const setStatus = useSetRhythmLogStatus();

  const today = rhythmToday();
  const earliest = shiftRhythmDate(today, -RHYTHM_HISTORY_DAYS);
  const [date, setDate] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ habit?: RhythmHabit } | null>(null);
  const [note, setNote] = useState<{ habit: RhythmHabit; date: string } | null>(null);
  const [deleting, setDeleting] = useState<RhythmHabit | null>(null);
  const selectedDate = date ?? today;
  const active = habits.filter((habit) => habit.is_active);
  const paused = habits.filter((habit) => !habit.is_active);
  const busy = authLoading || habitQuery.isLoading || logQuery.isLoading;
  const hasError = habitQuery.isError || logQuery.isError;
  const activeIds = new Set(active.map((habit) => habit.id));
  const todayLogs = logs.filter((log) => log.log_date === today && activeIds.has(log.habit_id));
  const done = todayLogs.filter((log) => log.status === 'DONE').length;
  const rest = todayLogs.length - done;
  const pending = active.length - todayLogs.length;
  const currentWeek = summarizeRhythmWeek(active, logs, today, today);
  const weeklyCompleted = currentWeek.reduce((sum, row) => sum + Math.min(row.done, row.target), 0);
  const weeklyTarget = currentWeek.reduce((sum, row) => sum + row.target, 0);
  const current = selectedDate >= rhythmWeekDates(today)[0];
  const historicalWeek = current ? currentWeek : summarizeRhythmWeek(habits, logs, selectedDate, today)
    .filter((row) => row.done > 0 || row.rest > 0);
  const editingHabit = editor?.habit;

  const selectDate = (value: string) => {
    if (value >= earliest && value <= today) setDate(value === today ? null : value);
  };
  const openDate = (value: string) => {
    selectDate(value);
    const journal = document.getElementById('rhythm-journal');
    journal?.focus({ preventScroll: true });
    journal?.scrollIntoView({ block: 'start' });
  };
  const saveHabit = async (payload: { title: string; weekly_target: number; color: RhythmColor }, id?: string) => {
    try {
      if (id) await update.mutateAsync({ id, updates: payload });
      else await create.mutateAsync(payload);
      setEditor(null);
      toast.success(id ? 'Đã cập nhật thói quen.' : 'Đã thêm thói quen.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được thói quen.');
    }
  };
  const toggleActive = async (habit: RhythmHabit) => {
    try {
      await update.mutateAsync({ id: habit.id, updates: { is_active: !habit.is_active } });
      setEditor(null);
      toast.success(habit.is_active ? 'Đã tạm dừng. Lịch sử vẫn được lưu.' : 'Đã theo dõi lại.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không cập nhật được thói quen.');
    }
  };
  const saveLog = async (habitId: string, logDate: string, status: RhythmLogStatus | null, content?: string | null) => {
    if (setStatus.isPending || logDate < earliest || logDate > today) return false;
    try {
      await setStatus.mutateAsync({ habitId, logDate, status, note: content });
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được ghi nhận.');
      return false;
    }
  };
  const toggleLog = (habit: RhythmHabit, status: RhythmLogStatus) => {
    const log = logs.find((entry) => entry.habit_id === habit.id && entry.log_date === selectedDate);
    if (log?.status === status && log.note) {
      setNote({ habit, date: selectedDate });
      return;
    }
    void saveLog(habit.id, selectedDate, log?.status === status ? null : status);
  };
  const seed = async () => {
    try {
      await bulk.mutateAsync(RHYTHM_TEMPLATES);
      toast.success('Đã thêm 4 thói quen mẫu.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không tạo được thói quen.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <QuickEntry entry="habit" open={() => setEditor({})} />
      <header className="flex items-center justify-between gap-2">
        <h1 className="app-page-title">Nhịp sống</h1>
        <Button variant="outline" onClick={() => setEditor({})}><Plus aria-hidden="true" className="size-4" /> Thêm thói quen</Button>
      </header>

      {hasError ? (
        <ErrorState title="Không tải được nhịp sống" onRetry={() => { void habitQuery.refetch(); void logQuery.refetch(); }} />
      ) : busy ? (
        <div className="space-y-4" aria-label="Đang tải nhịp sống"><Skeleton className="h-42 rounded-3xl" /><Skeleton className="h-64 rounded-3xl" /></div>
      ) : habits.length === 0 ? (
        <section className="rounded-3xl border border-[#ddd2f2] bg-[#f1ecfa] p-5 dark:border-[#49395e] dark:bg-[#281e37] sm:p-7">
          <h2 className="text-xl font-bold text-foreground">Thói quen đầu tiên của bạn</h2>
          <p className="mt-2 max-w-md text-sm text-text-secondary">Chọn một việc bạn muốn duy trì và đặt số ngày thực hiện mỗi tuần. Bạn có thể ghi ngày làm và ngày nghỉ.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => setEditor({})}><Plus aria-hidden="true" className="size-4" /> Tự tạo thói quen</Button>
            <Button variant="outline" onClick={seed} disabled={bulk.isPending}><Sparkles aria-hidden="true" className="size-4" /> {bulk.isPending ? 'Đang thêm…' : 'Dùng 4 mẫu gợi ý'}</Button>
          </div>
        </section>
      ) : (
        <>
          <section aria-labelledby="rhythm-summary-title" className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#2d2343] p-5 text-[#f9f5ff] sm:p-6">
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#7553a8_0%,transparent_67%)]" />
            <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.87fr)] sm:items-end">
              <div>
                <p className="flex items-center gap-2 text-xs font-semibold text-[#e3d5fa]"><CalendarDays aria-hidden="true" className="size-4" /><time dateTime={today}>{rhythmDateLabel(today)}</time></p>
                <h2 id="rhythm-summary-title" className="mt-2 text-[clamp(1.7rem,4.5vw,2.65rem)] font-bold leading-tight tracking-[-0.045em]">Nhịp hôm nay</h2>
                <ul className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#ede5fc]">
                  <li className="inline-flex items-center gap-1"><Check aria-hidden="true" className="size-3.5 text-[#adf3d5]" /><strong className="tabular-nums">{done}</strong> đã làm</li>
                  <li className="inline-flex items-center gap-1"><Coffee aria-hidden="true" className="size-3.5 text-[#e5d1fc]" /><strong className="tabular-nums">{rest}</strong> nghỉ</li>
                  <li><strong className="tabular-nums">{pending}</strong> chưa ghi</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[#eee5fc]">Mục tiêu tuần này</span>
                  <span className="shrink-0 text-sm font-bold tabular-nums">{weeklyTarget ? `${weeklyCompleted} / ${weeklyTarget} buổi` : 'Chưa đặt mục tiêu'}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/25" aria-hidden="true"><div className="h-full rounded-full bg-[#d5c2ff]" style={{ width: `${weeklyTarget ? (weeklyCompleted / weeklyTarget) * 100 : 0}%` }} /></div>
              </div>
            </div>
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <RhythmJournal today={today} earliest={earliest} selectedDate={selectedDate} habits={habits} logs={logs}
              busy={setStatus.isPending} onSelectDate={selectDate} onSetStatus={toggleLog} onNote={(habit) => setNote({ habit, date: selectedDate })} />
            <RhythmWeekProgress current={current} rows={historicalWeek} onEdit={(habit) => setEditor({ habit })} />
          </div>

          <GithubHeatmap habits={habits} logs={logs} today={today} earliest={earliest} selectedDate={selectedDate} onOpenDate={openDate} />

          {paused.length > 0 && (
            <section aria-labelledby="rhythm-paused-title" className="rounded-3xl border border-border bg-card p-4 sm:p-5">
              <h2 id="rhythm-paused-title" className="flex items-center gap-2 text-base font-bold text-foreground"><Pause aria-hidden="true" className="size-4 text-text-muted" /> Đang tạm dừng</h2>
              <ul className="mt-2 divide-y divide-border">
                {paused.map((habit) => (
                  <li key={habit.id} className="flex flex-wrap items-center justify-between gap-2 py-2 last:pb-0">
                    <span className="text-sm font-medium text-foreground">{habit.title}</span>
                    <Button size="sm" variant="outline" aria-label={`Quản lý · ${habit.title}`} onClick={() => setEditor({ habit })}>Quản lý</Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {editor && (
        <RhythmHabitModal key={editingHabit?.id ?? 'new'} isOpen editingHabit={editingHabit}
          isSaving={create.isPending || update.isPending}
          onClose={() => { if (!create.isPending && !update.isPending) setEditor(null); }}
          onSave={saveHabit}
          onToggleActive={editingHabit ? () => toggleActive(editingHabit) : undefined}
          onDelete={editingHabit ? () => { setDeleting(editingHabit); setEditor(null); } : undefined} />
      )}

      {note && (
        <RhythmLogModal key={`${note.habit.id}-${note.date}`} habit={note.habit} date={note.date}
          busy={setStatus.isPending}
          log={logs.find((entry) => entry.habit_id === note.habit.id && entry.log_date === note.date)}
          onClose={() => { if (!setStatus.isPending) setNote(null); }}
          onSave={async (status, content) => {
            if (await saveLog(note.habit.id, note.date, status, content)) setNote(null);
          }} />
      )}

      {deleting && (
        <ConfirmDialog isOpen onClose={() => { if (!remove.isPending) setDeleting(null); }} isDestructive
          isLoading={remove.isPending} title="Xoá thói quen?"
          description={`“${deleting.title}” và tất cả ghi nhận, ghi chú của thói quen này sẽ bị xoá.`}
          confirmText="Xoá thói quen"
          onConfirm={async () => {
            try {
              await remove.mutateAsync(deleting.id);
              toast.success('Đã xoá thói quen.');
            } catch (error) {
              toast.error(error instanceof Error ? error.message : 'Không xoá được thói quen.');
            }
          }} />
      )}
    </div>
  );
}
