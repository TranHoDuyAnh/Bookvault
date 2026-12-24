'use client';

import { addMonths, format, parseISO } from 'date-fns';
import { ArrowLeft, ArrowRight, CalendarDays, ExternalLink, RotateCw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useGoogleCalendar } from '@/hooks/useGoogleCalendar';
import { calendarEventTime, eventsOnDay } from '@/lib/google-calendar/dates';
import { buildMonthCalendar } from '@/lib/dates';
import { cn } from '@/lib/utils';

const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const monthLabel = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' });
const dayLabel = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', month: 'long', day: 'numeric' });

export function GoogleCalendarDaybook({ today, userId }: { today: string; userId?: string }) {
  const [selection, setSelection] = useState<string | null>(null);
  const day = selection ?? today;
  const month = day.slice(0, 7);
  const query = useGoogleCalendar(userId, month);
  const connection = query.data?.connection;
  if (!userId || connection === 'unavailable' || (query.isPending && !selection)) return null;

  const canBrowse = connection !== 'disconnected' && connection !== 'reconnect';
  const { cells } = buildMonthCalendar(`${month}-01`);
  const events = query.data?.events ?? [];
  const agenda = eventsOnDay(events, day);
  const selectedDate = parseISO(day);

  return (
    <section aria-labelledby="today-google-calendar" className="min-w-0 overflow-hidden rounded-3xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-4 py-2 sm:px-5">
        <h2 id="today-google-calendar" className="flex items-center gap-2 text-base font-bold">
          <CalendarDays aria-hidden="true" className="size-4 text-primary" /> Google Calendar
        </h2>
        {canBrowse && (
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="icon" aria-label="Tháng trước" onClick={() => setSelection(format(addMonths(selectedDate, -1), 'yyyy-MM-dd'))}>
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Button>
            <span className="text-sm font-semibold first-letter:uppercase" aria-live="polite">{monthLabel.format(selectedDate)}</span>
            <Button type="button" variant="ghost" size="icon" aria-label="Tháng sau" onClick={() => setSelection(format(addMonths(selectedDate, 1), 'yyyy-MM-dd'))}>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      {!canBrowse ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
          <p className="text-sm text-text-muted">
            {connection === 'reconnect' ? 'Google cần bạn cấp lại quyền đọc lịch.' : 'Kết nối để xem lịch Google chính của bạn tại đây.'}
          </p>
          <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
            href={connection === 'reconnect' ? '/app/settings?google-calendar=reconnect#google-calendar' : '/app/settings#google-calendar'}>
            {connection === 'reconnect' ? 'Kết nối lại' : 'Kết nối Google Calendar'}
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-[minmax(15rem,0.9fr)_minmax(0,1.1fr)]">
          <div className="px-4 py-3 sm:px-5">
            <div className="mx-auto grid max-w-sm grid-cols-7 text-center">
              {weekdays.map((weekday) => <span key={weekday} className="py-1 text-xs font-semibold text-text-muted">{weekday}</span>)}
              {cells.map((date) => {
                if (!date.startsWith(month)) return <span key={date} aria-hidden="true" />;
                const active = date === day;
                const hasEvents = eventsOnDay(events, date).length > 0;
                return (
                  <button key={date} type="button" onClick={() => setSelection(date === today ? null : date)}
                    aria-pressed={active} aria-current={date === today ? 'date' : undefined}
                    aria-label={`${dayLabel.format(parseISO(date))}${hasEvents ? ', có sự kiện' : ''}`}
                    className={cn('relative grid min-h-11 cursor-pointer place-items-center rounded-xl text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-ring',
                      active ? 'bg-primary font-bold text-primary-foreground' : 'hover:bg-accent',
                      date === today && !active && 'font-bold text-primary')}>
                    {Number(date.slice(-2))}
                    {hasEvents && <span aria-hidden="true" className="absolute bottom-1.5 size-1 rounded-full bg-current" />}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="min-w-0 space-y-3 border-t border-border bg-secondary/60 p-4 sm:p-5 md:border-t-0 md:border-l">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold first-letter:uppercase">{day === today ? 'Hôm nay' : dayLabel.format(selectedDate)}</h3>
              {day !== today && <Button type="button" size="sm" variant="outline" onClick={() => setSelection(null)}>Về hôm nay</Button>}
            </div>
            {query.isFetching && !query.data && <p role="status" className="text-sm text-text-muted">Đang tải lịch…</p>}
            {query.isError && (
              <div className="space-y-2">
                <p role="alert" className="text-sm text-text-muted">{query.error.message}</p>
                <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
                  <RotateCw className="size-4" aria-hidden="true" /> Thử lại
                </Button>
              </div>
            )}
            {query.isSuccess && agenda.length === 0 && <p className="text-sm text-text-muted">Không có sự kiện trong ngày này.</p>}
            {agenda.length > 0 && (
              <ul aria-label="Sự kiện trong ngày" className="space-y-2">
                {agenda.map((event) => (
                  <li key={event.id} className="rounded-xl border border-border border-l-3 border-l-primary bg-card">
                    {event.url ? (
                      <a href={event.url} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-3 rounded-xl p-3 hover:bg-accent">
                        <span className="min-w-0 flex-1"><EventText title={event.title} time={calendarEventTime(event, day)} /></span>
                        <ExternalLink aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
                      </a>
                    ) : <div className="p-3"><EventText title={event.title} time={calendarEventTime(event, day)} /></div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function EventText({ title, time }: { title: string; time: string }) {
  return (
    <>
      <span className="block text-xs font-medium tabular-nums text-text-muted">{time}</span>
      <span className="block wrap-break-word text-sm font-semibold">{title}</span>
    </>
  );
}
