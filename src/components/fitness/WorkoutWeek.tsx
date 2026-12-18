'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Check, ChevronRight } from 'lucide-react';
import { WEEKDAY_LABELS, formatFitnessDate, formatFitnessTime } from '@/lib/fitness';
import { cn } from '@/lib/utils';
import type { WorkoutSession, WorkoutTemplate } from '@/types/database';

export const SLOT_LABEL = { MORNING: 'Sáng', EVENING: 'Tối', ANY: '' } as const;

export function WorkoutWeek({
  week,
  today,
  templates,
  historyByDate,
  open,
  historyLoading,
  historyError,
  scheduleLoading,
  scheduleError,
}: {
  week: string[];
  today: string;
  templates: WorkoutTemplate[];
  historyByDate: ReadonlyMap<string, WorkoutSession[]>;
  open?: WorkoutSession | null;
  historyLoading: boolean;
  historyError: boolean;
  scheduleLoading: boolean;
  scheduleError: boolean;
}) {
  const [selected, setSelected] = useState<string>();
  const activeDate = selected && week.includes(selected) ? selected : today;
  const days = week.map((date, index) => ({
    date,
    index,
    history: historyByDate.get(date) ?? [],
    planned: templates.filter((template) => template.is_active && template.weekdays.includes(index + 1)),
    inProgress: open?.session_date === date ? open : null,
  }));
  const activeDay = days[week.indexOf(activeDate)];
  const remaining = activeDay.planned.filter((template) =>
    template.id !== activeDay.inProgress?.template_id
    && !activeDay.history.some((session) => session.template_id === template.id)
  );
  const completedCount = days.reduce((count, day) => count + day.history.length, 0);

  return (
    <section aria-labelledby="schedule-title" className="min-w-0 self-stretch rounded-3xl border border-border bg-card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="schedule-title" className="flex items-center gap-2 text-base font-bold text-foreground">
          <CalendarDays aria-hidden="true" className="h-4 w-4 text-text-muted" /> Lịch tuần này
        </h2>
        {!historyLoading && !historyError && (
          <p className="text-xs font-medium text-text-secondary"><span className="font-bold tabular-nums text-foreground">{completedCount}</span> buổi đã tập</p>
        )}
      </div>
      <div role="group" aria-label="Chọn ngày tập" className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {days.map(({ date, index, history, planned, inProgress }) => {
          const isSelected = date === activeDate;
          const status = inProgress ? 'Đang tập' : history.length ? 'Đã tập' : planned.length ? 'Có lịch tập' : '';
          return (
            <button
              key={date}
              type="button"
              aria-label={[formatFitnessDate(date), date === today ? 'Hôm nay' : '', status].filter(Boolean).join(' · ')}
              aria-pressed={isSelected}
              aria-controls="fitness-selected-day"
              onClick={() => setSelected(date)}
              className={cn(
                'flex min-h-[4.25rem] min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                isSelected ? 'border-transparent bg-lime-200 text-[#192510]' : 'border-transparent bg-secondary text-foreground hover:border-input hover:bg-accent',
                date === today && !isSelected && 'border-current',
              )}
            >
              <span className="font-medium opacity-75">{WEEKDAY_LABELS[index + 1]}</span>
              <span className="text-[17px] font-bold leading-tight tabular-nums">{date.slice(-2)}</span>
              <span aria-hidden="true" className="flex h-3 items-center justify-center">
                {history.length > 0 ? <Check className="h-3 w-3 stroke-[2.8]" /> : (planned.length > 0 || inProgress) && <span className="size-1.5 rounded-full bg-current" />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 text-[11px] text-text-muted">
        <span className="flex items-center gap-1"><span aria-hidden="true" className="size-1.5 rounded-full bg-current" /> Có lịch tập</span>
        <span className="flex items-center gap-1"><Check aria-hidden="true" className="size-3 stroke-[2.6]" /> Đã tập</span>
      </div>
      <div id="fitness-selected-day" className="mt-4 border-t border-border pt-3">
        <p aria-live="polite" className="text-sm font-semibold text-foreground">
          <time dateTime={activeDate}>{formatFitnessDate(activeDate)}</time>
          {activeDate === today && <span className="ml-2 text-xs font-medium text-text-muted">Hôm nay</span>}
        </p>
        {activeDay.history.length === 0 && !activeDay.inProgress && remaining.length === 0 && (
          <p className="mt-1.5 text-sm text-text-muted">
            {scheduleLoading || historyLoading ? 'Đang tải lịch tập…' : scheduleError || historyError ? 'Chưa tải được dữ liệu tập.' : 'Không có buổi tập cho ngày này.'}
          </p>
        )}
        <ul className="mt-1 divide-y divide-border">
          {activeDay.inProgress && (
            <DayLink href={`/app/fitness/session/${activeDay.inProgress.id}`} name={activeDay.inProgress.name} status="Đang tập" />
          )}
          {activeDay.history.map((session) => (
            <DayLink key={session.id} href={`/app/fitness/session/${session.id}`} name={session.name} status={`${formatFitnessTime(new Date(session.started_at))} · Đã tập`} />
          ))}
          {remaining.map((template) => (
            <DayLink key={template.id} href={`#workout-${template.id}`} name={template.name} status={[SLOT_LABEL[template.slot], 'Theo lịch'].filter(Boolean).join(' · ')} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function DayLink({ href, name, status }: { href: string; name: string; status: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-11 items-center gap-2 rounded-lg py-1.5 text-sm hover:bg-accent">
        <span className="min-w-0 flex-1 font-medium text-foreground">{name}</span>
        <span className="shrink-0 text-right text-xs text-text-muted">{status}</span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
      </Link>
    </li>
  );
}
