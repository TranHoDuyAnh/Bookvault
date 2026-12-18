import Link from 'next/link';
import { CalendarHeart } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { formatDaysLabel } from '@/lib/dates';
import type { TaskGroups, todayCalendarEntries, todayInVietnam } from '@/lib/today';
import { TodayTasks } from './TodayTasks';

export function TodayUpcoming({
  events, groups, day, datesError, retryDates,
}: {
  events: ReturnType<typeof todayCalendarEntries>;
  groups: TaskGroups;
  day: ReturnType<typeof todayInVietnam>;
  datesError: boolean;
  retryDates: () => void;
}) {
  if (!events.length && !groups.soon.length && !datesError) return null;
  return (
    <section id="today-events" aria-labelledby="today-dates-title" className="min-w-0 scroll-mt-20 rounded-3xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 px-4 pt-4 sm:px-5">
        <h2 id="today-dates-title" className="flex items-center gap-2 text-base font-bold text-foreground">
          <CalendarHeart aria-hidden="true" className="size-4 text-text-muted" /> Trên lịch
        </h2>
        <Link href="/app/dates" className="text-xs font-medium text-text-muted hover:text-foreground">Mở lịch</Link>
      </div>
      {datesError && (
        <p role="alert" className="px-4 pt-2 text-sm text-text-secondary">Không tải được ngày quan trọng.{' '}
          <button type="button" onClick={retryDates} className="text-primary hover:underline">Thử lại</button>
        </p>
      )}
      {events.length > 0 && (
        <ul className="mx-4 mb-3 mt-2 divide-y divide-border sm:mx-5">
          {events.slice(0, 4).map(({ entry, days, date }) => (
            <li key={entry.id} className="flex min-w-0 items-center gap-3 py-2.5">
              <time dateTime={date} className="grid min-h-10 min-w-12 place-items-center rounded-lg bg-secondary px-1 text-xs font-bold tabular-nums text-foreground">{format(parseISO(date), 'dd/MM')}</time>
              <span className="min-w-0 flex-1 wrap-break-word text-sm font-medium text-foreground">{entry.title}</span>
              <span className={days <= 1 ? 'shrink-0 text-xs font-semibold text-warning' : 'shrink-0 text-xs text-text-muted'}>{formatDaysLabel(days)}</span>
            </li>
          ))}
          {events.length > 4 && <li className="pt-2"><Link href="/app/dates" className="inline-flex min-h-10 items-center text-xs font-semibold text-primary hover:underline">Xem {events.length - 4} mốc khác</Link></li>}
        </ul>
      )}
      {groups.soon.length > 0 && (
        <details className="mt-2 border-t border-border">
          <summary className="min-h-12 cursor-pointer px-4 py-3 text-sm font-medium text-foreground sm:px-5">
            {groups.soon.length} việc trong 7 ngày tới
          </summary>
          <TodayTasks period="upcoming" groups={groups} day={day} />
        </details>
      )}
      {!groups.soon.length && !events.length && datesError && <div className="h-3" />}
    </section>
  );
}
