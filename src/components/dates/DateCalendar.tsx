'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { buildMonthCalendar } from '@/lib/dates';
import { calendarDateLabel, formatLunarFields, vietnamLunarDate } from '@/lib/vietnamCalendar';
import { cn } from '@/lib/utils';

const WEEKDAY = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function DateCalendar({
  month, grid, today, selected, events, onMove, onToday, onSelect,
}: {
  month: string;
  grid: ReturnType<typeof buildMonthCalendar>;
  today: string;
  selected: string | null;
  events: ReadonlyMap<string, number>;
  onMove: (offset: number) => void;
  onToday: () => void;
  onSelect: (date: string, pointer: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const tabDate = (focused && grid.cells.includes(focused) ? focused : null)
    ?? selected ?? (grid.cells.includes(today) ? today : grid.first);

  const moveFocus = (event: KeyboardEvent, date: string) => {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const destination = format(addDays(parseISO(date), offset), 'yyyy-MM-dd');
    root.current?.querySelector<HTMLButtonElement>(`[data-calendar-date="${destination}"]`)?.focus();
  };

  return (
    <section aria-labelledby="dates-month-title" className="min-w-0 space-y-3 rounded-3xl border border-border bg-card p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 id="dates-month-title" aria-live="polite" className="text-base font-bold text-foreground">Tháng {Number(month.slice(5, 7))}/{month.slice(0, 4)}</h2>
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="icon" className="size-10" aria-label="Tháng trước" onClick={() => onMove(-1)}><ChevronLeft aria-hidden="true" className="size-4" /></Button>
          <Button variant="outline" size="sm" onClick={onToday}>Hôm nay</Button>
          <Button variant="ghost" size="icon" className="size-10" aria-label="Tháng sau" onClick={() => onMove(1)}><ChevronRight aria-hidden="true" className="size-4" /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-text-muted" aria-hidden="true">{WEEKDAY.map((day) => <span key={day}>{day}</span>)}</div>
      <div ref={root} role="group" aria-label="Chọn ngày trên lịch tháng" className="grid grid-cols-7 gap-1">
        {grid.cells.map((date) => {
          const lunar = vietnamLunarDate(date);
          const count = events.get(date) ?? 0;
          const inMonth = date >= grid.first && date <= grid.last;
          const isSelected = date === selected;
          return (
            <button key={date} type="button" data-calendar-date={date} tabIndex={date === tabDate ? 0 : -1}
              aria-current={date === today ? 'date' : undefined} aria-pressed={isSelected}
              aria-label={[calendarDateLabel(date), lunar ? formatLunarFields(lunar) : '', count ? `${count} sự kiện` : ''].filter(Boolean).join(' · ')}
              onClick={(event) => onSelect(date, event.detail > 0)} onFocus={() => setFocused(date)} onKeyDown={(event) => moveFocus(event, date)}
              className={cn('relative flex min-h-12 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-transparent text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring sm:min-h-15',
                !inMonth && 'text-text-muted/70',
                date === today && !isSelected && 'border-[#9d6795] bg-[#f8eaf4] dark:border-[#bc87b5] dark:bg-[#3e2939]',
                isSelected && 'bg-[#733e64] text-white hover:bg-[#66365a] dark:bg-[#f0c2e0] dark:text-[#38152e] dark:hover:bg-[#e9afd7]',
              )}>
              <span className="text-sm font-bold leading-none tabular-nums">{Number(date.slice(-2))}</span>
              <span className="min-h-3 text-[9px] font-medium leading-none opacity-85 tabular-nums sm:text-[10px]">
                {lunar && (lunar.day === 1 ? `1/${lunar.month}${lunar.leap ? 'n' : ''}` : lunar.day)}
              </span>
              {count > 0 && <span aria-hidden="true" className="absolute bottom-1 size-1 rounded-full bg-current" />}
            </button>
          );
        })}
      </div>
      <p className="border-t border-border pt-2 text-xs text-text-muted">Số nhỏ là ngày âm · Dấu chấm là ngày có sự kiện</p>
    </section>
  );
}
