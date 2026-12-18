'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { CalendarRange } from 'lucide-react';
import { parseISO } from 'date-fns';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { buildGithubHeatmapGrid, shiftRhythmDate } from '@/lib/rhythm';
import type { RhythmHabit, RhythmLog } from '@/types/database';
import { cn } from '@/lib/utils';

const LEVELS = [
  'bg-secondary',
  'bg-[#e2d7ff] dark:bg-[#493963]',
  'bg-[#b9a3ed] dark:bg-[#6a5196]',
  'bg-[#8769c4] dark:bg-[#a98de6]',
  'bg-[#59428b] dark:bg-[#d2bdfb]',
];
const REST = 'bg-[#cce9df] dark:bg-[#2a6254]';
const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function GithubHeatmap({
  habits, logs, today, earliest, selectedDate, onOpenDate,
}: {
  habits: RhythmHabit[];
  logs: RhythmLog[];
  today: string;
  earliest: string;
  selectedDate: string;
  onOpenDate: (date: string) => void;
}) {
  const [habitId, setHabitId] = useState('');
  const [weeks, setWeeks] = useState(13);
  const [focused, setFocused] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const selectedHabit = habits.find((habit) => habit.id === habitId);
  const { columns, totalDoneInRange, activeDaysCount } = useMemo(() =>
    buildGithubHeatmapGrid({ habits, logs, selectedHabitId: selectedHabit?.id, weeksCount: weeks, today: parseISO(today) }),
  [habits, logs, selectedHabit?.id, today, weeks]);

  useEffect(() => {
    const container = scroller.current;
    if (container) container.scrollLeft = container.scrollWidth - container.clientWidth;
  }, [weeks]);

  const first = columns[0].weekStart;
  const focusDate = focused ?? (selectedDate >= first ? selectedDate : today);
  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, date: string) => {
    const delta = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    const next = shiftRhythmDate(date, delta);
    if (next >= first && next <= today) {
      scroller.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus();
    }
  };

  return (
    <section id="rhythm-history" aria-labelledby="rhythm-history-title" className="min-w-0 space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="rhythm-history-title" className="flex items-center gap-2 text-base font-bold text-foreground">
            <CalendarRange aria-hidden="true" className="size-4 text-text-muted" /> Lịch sử thói quen
          </h2>
          <p className="mt-1 text-xs text-text-muted">{totalDoneInRange} lượt hoàn thành · {activeDaysCount} ngày có hoạt động</p>
        </div>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Select aria-label="Lọc lịch sử theo thói quen" className="max-w-48" value={selectedHabit?.id ?? ''} onChange={(event) => setHabitId(event.target.value)}>
            <option value="">Mọi thói quen</option>
            {habits.map((habit) => <option key={habit.id} value={habit.id}>{habit.title}{habit.is_active ? '' : ' (tạm dừng)'}</option>)}
          </Select>
          <Select aria-label="Khoảng lịch sử" value={weeks} onChange={(event) => { setWeeks(Number(event.target.value)); setFocused(null); }}>
            {[13, 26, 52].map((range) => <option key={range} value={range}>{range} tuần</option>)}
          </Select>
        </div>
      </div>
      <div ref={scroller} className="overflow-x-auto py-1" aria-label="Biểu đồ lịch sử">
        <div className="flex w-max gap-1.5 sm:gap-2">
          <div aria-hidden="true" className="sticky left-0 z-10 flex flex-col gap-1 bg-card pr-1 pt-5 text-[10px] text-text-muted">
            {DAYS.map((day) => <span key={day} className="grid size-5 place-items-center">{day}</span>)}
          </div>
          {columns.map((column) => (
            <div key={column.weekStart} className="flex w-5 shrink-0 flex-col gap-1">
              <div aria-hidden="true" className="h-4 w-max text-[10px] text-text-muted">{(column.weekStart === first || column.monthLabel) && `T${Number(column.weekStart.slice(5, 7))}`}</div>
              {column.days.map((cell) => (
                <button key={cell.date} type="button" disabled={cell.isFuture} data-date={cell.date}
                  aria-label={`${cell.dateLabel} · ${cell.doneCount} đã làm · ${cell.restCount} nghỉ`}
                  aria-current={cell.date === today ? 'date' : undefined}
                  aria-pressed={cell.date === selectedDate}
                  tabIndex={cell.date === focusDate ? 0 : -1}
                  title={`${cell.dateLabel} · ${cell.doneCount} đã làm · ${cell.restCount} nghỉ`}
                  onFocus={() => setFocused(cell.date)}
                  onKeyDown={(event) => moveFocus(event, cell.date)}
                  onClick={() => onOpenDate(cell.date)}
                  className={cn(
                    'size-5 shrink-0 cursor-pointer rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default',
                    cell.isFuture ? 'border border-dashed border-border' : cell.isRestOnly ? REST : LEVELS[cell.level],
                    cell.date === selectedDate && 'ring-1 ring-primary ring-offset-1 ring-offset-card',
                  )}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-muted">
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className={cn('size-3 rounded-xs', LEVELS[0])} /> Chưa ghi</span>
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className={cn('size-3 rounded-xs', REST)} /> Chỉ nghỉ</span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="flex gap-0.5">{LEVELS.slice(1).map((level) => <span key={level} className={cn('size-3 rounded-xs', level)} />)}</span>
            1 đến 4+ lượt đã làm
          </span>
        </div>
        <div className="max-w-full sm:w-42">
          <Input label="Mở nhật ký theo ngày" aria-label="Mở nhật ký theo ngày" type="date" min={earliest} max={today} value={selectedDate}
            onChange={(event) => { if (event.target.validity.valid && event.target.value) onOpenDate(event.target.value); }} />
        </div>
      </div>
    </section>
  );
}
