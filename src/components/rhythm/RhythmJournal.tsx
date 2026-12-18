import { CalendarDays, Check, ChevronLeft, ChevronRight, Coffee } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { rhythmDateLabel, rhythmWeekDates, shiftRhythmDate } from '@/lib/rhythm';
import { cn } from '@/lib/utils';
import type { RhythmHabit, RhythmLog, RhythmLogStatus } from '@/types/database';
import { HabitRhythmCard } from './HabitRhythmCard';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function RhythmJournal({
  today, selectedDate, earliest, habits, logs, busy, onSelectDate, onSetStatus, onNote,
}: {
  today: string;
  selectedDate: string;
  earliest: string;
  habits: RhythmHabit[];
  logs: RhythmLog[];
  busy: boolean;
  onSelectDate: (date: string) => void;
  onSetStatus: (habit: RhythmHabit, status: RhythmLogStatus) => void;
  onNote: (habit: RhythmHabit) => void;
}) {
  const week = rhythmWeekDates(selectedDate);
  const logByHabit = new Map(logs.filter((log) => log.log_date === selectedDate).map((log) => [log.habit_id, log]));
  const rows = habits.filter((habit) => habit.is_active || (selectedDate !== today && logByHabit.has(habit.id)));
  const pausedToday = selectedDate === today ? habits.filter((habit) => !habit.is_active && logByHabit.has(habit.id)) : [];
  const previous = shiftRhythmDate(selectedDate, -7);
  const next = shiftRhythmDate(selectedDate, 7);
  const weekdayCounts = new Map<string, { done: number; rest: number }>();
  for (const log of logs) {
    if (log.log_date < week[0] || log.log_date > week[6]) continue;
    const counts = weekdayCounts.get(log.log_date) ?? { done: 0, rest: 0 };
    if (log.status === 'DONE') counts.done++;
    else counts.rest++;
    weekdayCounts.set(log.log_date, counts);
  }
  const renderRow = (habit: RhythmHabit) => (
    <HabitRhythmCard
      key={habit.id}
      habit={habit}
      log={logByHabit.get(habit.id)}
      busy={busy}
      onSetStatus={(status) => onSetStatus(habit, status)}
      onNote={() => onNote(habit)}
    />
  );

  return (
    <section id="rhythm-journal" tabIndex={-1} aria-labelledby="rhythm-journal-title" className="min-w-0 scroll-mt-20 space-y-3 rounded-3xl border border-border bg-card p-4 focus-visible:outline-2 focus-visible:outline-ring sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 id="rhythm-journal-title" className="flex items-center gap-2 text-base font-bold text-foreground">
          <CalendarDays aria-hidden="true" className="size-4 text-text-muted" /> Nhật ký theo ngày
        </h2>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Tuần trước" disabled={week[0] <= earliest} onClick={() => onSelectDate(previous < earliest ? earliest : previous)}><ChevronLeft aria-hidden="true" className="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="Tuần sau" disabled={week[6] >= today} onClick={() => onSelectDate(next > today ? today : next)}><ChevronRight aria-hidden="true" className="size-4" /></Button>
        </div>
      </div>
      <div role="group" aria-label="Chọn ngày trong tuần" className="grid grid-cols-7 gap-1">
        {week.map((date, index) => {
          const count = weekdayCounts.get(date);
          const selected = date === selectedDate;
          return (
            <button
              key={date}
              type="button"
              aria-label={`${rhythmDateLabel(date)} · ${count?.done ?? 0} đã làm · ${count?.rest ?? 0} nghỉ`}
              aria-current={date === today ? 'date' : undefined}
              aria-pressed={selected}
              disabled={date < earliest || date > today}
              onClick={() => onSelectDate(date)}
              className={cn(
                'flex min-h-17 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent bg-secondary text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-45',
                selected && 'bg-[#51407d] text-white hover:bg-[#423265] dark:bg-[#e2d8ff] dark:text-[#2a2043] dark:hover:bg-[#d7c9ff]',
                date === today && !selected && 'border-[#8b71c3] dark:border-[#a48bdb]',
              )}
            >
              <span className="text-[10px] font-medium opacity-85">{WEEKDAYS[index]}</span>
              <span className="text-base font-bold leading-tight tabular-nums">{date.slice(-2)}</span>
              <span aria-hidden="true" className="flex h-3 items-center justify-center gap-0.5 text-[10px] font-semibold tabular-nums">
                {count?.done ? <><Check className="size-2.5" />{count.done}</> : count?.rest ? <Coffee className="size-3" /> : '·'}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border pt-2">
        <p className="text-sm font-semibold text-foreground" aria-live="polite">
          <time dateTime={selectedDate}>{rhythmDateLabel(selectedDate)}</time>
        </p>
        {selectedDate === today ? <span className="text-xs font-semibold text-text-muted">Hôm nay</span> : (
          <Button size="sm" variant="ghost" onClick={() => onSelectDate(today)}>Về hôm nay</Button>
        )}
      </div>
      {rows.length ? (
        <ul className="divide-y divide-border">
          {rows.map(renderRow)}
        </ul>
      ) : <p className="text-sm text-text-muted">{selectedDate === today ? 'Không có thói quen đang theo dõi.' : 'Không có ghi nhận cho ngày này.'}</p>}
      {pausedToday.length > 0 && (
        <details className="border-t border-border pt-2">
          <summary className="min-h-10 cursor-pointer py-2 text-xs font-medium text-text-secondary">
            {pausedToday.length} thói quen đã ghi trước khi tạm dừng
          </summary>
          <ul className="divide-y divide-border">{pausedToday.map(renderRow)}</ul>
        </details>
      )}
    </section>
  );
}
