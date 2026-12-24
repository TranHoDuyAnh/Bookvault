'use client';

import { addMonths, format, parseISO } from 'date-fns';
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useGoogleCalendar } from '@/hooks/useGoogleCalendar';
import { calendarEventTime, calendarNowAndNext, eventsOnDay, type CalendarEvent } from '@/lib/google-calendar/dates';
import { buildMonthCalendar } from '@/lib/dates';
import { cn } from '@/lib/utils';

const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const monthLabel = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' });
const dayLabel = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', month: 'long', day: 'numeric' });

export function GoogleCalendarDaybook({ today, now, userId }: { today: string; now: number; userId?: string }) {
  const [selection, setSelection] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const day = expanded ? selection ?? today : today;
  const month = day.slice(0, 7);
  const query = useGoogleCalendar(userId, month);
  const connection = query.data?.connection;
  if (!userId || connection === 'unavailable' || (query.isPending && !expanded)) return null;

  const canBrowse = connection !== 'disconnected' && connection !== 'reconnect';
  const events = query.data?.events ?? [];
  const agenda = eventsOnDay(events, day);
  const { allDay, slots } = calendarNowAndNext(agenda, now);
  const selectedDate = parseISO(day);
  const monthTitle = monthLabel.format(selectedDate);
  const notice = query.isError ? (
    <p role="alert" className="text-xs text-text-muted">
      Chưa tải được lịch.{' '}
      <button type="button" className="font-semibold text-primary hover:underline" onClick={() => void query.refetch()}>Thử lại</button>
    </p>
  ) : query.isFetching && !query.data ? (
    <p role="status" className="text-xs text-text-muted">Đang tải lịch…</p>
  ) : null;

  return (
    <section aria-labelledby="today-google-calendar" className="min-w-0 overflow-hidden rounded-3xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 sm:px-5">
        <h2 id="today-google-calendar" className={cn('flex items-center gap-2 text-sm font-bold sm:text-base', !canBrowse && 'py-3')}>
          <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-primary" /> Google Calendar
        </h2>
        {canBrowse && (
          <Button type="button" size="sm" variant="ghost" aria-expanded={expanded} aria-controls="today-google-calendar-month"
            className="px-2 text-primary" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Thu gọn' : 'Mở lịch'}
            <ChevronDown aria-hidden="true" className={cn('size-4', expanded && 'rotate-180')} />
          </Button>
        )}
      </div>

      {!canBrowse ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 sm:px-5">
          <p className="hidden text-sm text-text-muted lg:block">
            {connection === 'reconnect' ? 'Google cần bạn cấp lại quyền đọc lịch.' : 'Kết nối để xem lịch Google chính của bạn tại đây.'}
          </p>
          <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
            href={connection === 'reconnect' ? '/app/settings?google-calendar=reconnect#google-calendar' : '/app/settings#google-calendar'}>
            {connection === 'reconnect' ? 'Kết nối lại' : 'Kết nối Google Calendar'}
          </Link>
        </div>
      ) : (
        <>
          {!expanded && (
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start gap-2.5 p-3 sm:gap-5 sm:px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
              <div className="min-w-0">
                <h3 className="mb-1.5 px-0.5 text-xs font-semibold first-letter:uppercase sm:text-sm">{monthTitle}</h3>
                <MonthGrid today={today} day={day} />
              </div>
              <div className="min-w-0 space-y-1.5" role="group" aria-label="Lịch hôm nay">
                {allDay[0] && <EventTile event={allDay[0]} day={day} extraAllDay={allDay.length - 1} />}
                {slots.map(({ event, active }) => <EventTile key={event.id} event={event} day={day} active={active} />)}
                {notice}
                {query.isSuccess && slots.length === 0 && (
                  <p className="px-1 pt-1 text-xs text-text-muted">
                    {agenda.some((event) => !event.allDay) ? 'Hết lịch theo giờ hôm nay.' : 'Không có lịch theo giờ.'}
                  </p>
                )}
              </div>
            </div>
          )}
          <div id="today-google-calendar-month" hidden={!expanded}>
            {expanded && (
              <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="px-3 py-2 sm:px-5">
                  <div className="mb-1 flex items-center justify-between">
                    <Button type="button" variant="ghost" size="icon" aria-label="Tháng trước" onClick={() => setSelection(format(addMonths(selectedDate, -1), 'yyyy-MM-dd'))}>
                      <ArrowLeft className="size-4" aria-hidden="true" />
                    </Button>
                    <span className="text-sm font-semibold first-letter:uppercase" aria-live="polite">{monthTitle}</span>
                    <Button type="button" variant="ghost" size="icon" aria-label="Tháng sau" onClick={() => setSelection(format(addMonths(selectedDate, 1), 'yyyy-MM-dd'))}>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                  <MonthGrid today={today} day={day} events={events} onSelect={setSelection} />
                </div>
                <div className="min-w-0 space-y-2 border-t border-border bg-secondary/60 p-3 sm:p-5 md:border-t-0 md:border-l">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold first-letter:uppercase">{day === today ? 'Hôm nay' : dayLabel.format(selectedDate)}</h3>
                    {day !== today && <Button type="button" size="sm" variant="outline" onClick={() => setSelection(null)}>Về hôm nay</Button>}
                  </div>
                  {notice}
                  {query.isSuccess && agenda.length === 0 && <p className="text-sm text-text-muted">Không có sự kiện trong ngày này.</p>}
                  {agenda.length > 0 && (
                    <ul aria-label="Sự kiện trong ngày" className="space-y-1.5">
                      {agenda.map((event) => <li key={event.id}><EventTile event={event} day={day} detailed /></li>)}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function MonthGrid({ today, day, events = [], onSelect }: {
  today: string;
  day: string;
  events?: CalendarEvent[];
  onSelect?: (date: string) => void;
}) {
  const month = day.slice(0, 7);
  const { cells } = buildMonthCalendar(`${month}-01`);
  return (
    <div className="grid grid-cols-7 text-center">
      {weekdays.map((weekday) => <span key={weekday} className="pb-1 text-[10px] font-medium text-text-muted sm:text-xs">{weekday}</span>)}
      {cells.map((date) => {
        const inMonth = date.startsWith(month);
        const selected = date === day;
        const dayNumber = Number(date.slice(-2));
        if (!onSelect || !inMonth) {
          return (
            <span key={date} aria-current={date === today ? 'date' : undefined} className={cn(
              'grid aspect-square w-full max-w-5 place-self-center place-items-center rounded-full text-[11px] tabular-nums sm:max-w-7 sm:text-xs',
              selected ? 'bg-primary font-bold text-primary-foreground' : !inMonth && 'text-text-muted/60',
            )}>{dayNumber}</span>
          );
        }
        const hasEvents = eventsOnDay(events, date).length > 0;
        return (
          <button key={date} type="button" onClick={() => onSelect(date)}
            aria-pressed={selected} aria-current={date === today ? 'date' : undefined}
            aria-label={`${dayLabel.format(parseISO(date))}${hasEvents ? ', có sự kiện' : ''}`}
            className={cn('relative grid min-h-11 cursor-pointer place-items-center rounded-xl text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-ring',
              selected ? 'bg-primary font-bold text-primary-foreground' : 'hover:bg-accent',
              date === today && !selected && 'font-bold text-primary')}>
            {dayNumber}
            {hasEvents && <span aria-hidden="true" className="absolute bottom-1.5 size-1 rounded-full bg-current" />}
          </button>
        );
      })}
    </div>
  );
}

function EventTile({ event, day, active = false, detailed = false, extraAllDay = 0 }: {
  event: CalendarEvent;
  day: string;
  active?: boolean;
  detailed?: boolean;
  extraAllDay?: number;
}) {
  const allDay = event.allDay && !detailed;
  const className = cn(
    'flex min-w-0 items-center gap-1.5 rounded-xl px-2 py-1.5 sm:px-3',
    allDay ? 'bg-secondary' : 'bg-secondary/75',
    detailed && 'min-h-11 px-3 py-2',
    active && 'inset-ring-1 inset-ring-current/50',
    event.url && 'hover:brightness-95 focus-visible:outline-2 focus-visible:outline-ring',
  );
  const style = !allDay && event.color ? { backgroundColor: event.color.background, color: event.color.foreground } : undefined;
  const content = (
    <>
      {allDay && (
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-primary"
          style={event.color ? { backgroundColor: event.color.background } : undefined} />
      )}
      <span className="min-w-0 flex-1">
        <span className={cn('block text-xs font-semibold sm:text-sm', detailed ? 'wrap-break-word' : 'truncate')}>{event.title}</span>
        {!allDay && (
          <span className={cn('block text-[11px] whitespace-nowrap tabular-nums sm:text-xs', !event.color && 'text-text-secondary')}>
            {active && <span className="sr-only">Đang diễn ra. </span>}
            {calendarEventTime(event, day)}
          </span>
        )}
      </span>
      {extraAllDay > 0 && <span className="shrink-0 text-[10px] text-text-muted"><span className="sr-only">Thêm </span>+{extraAllDay}<span className="sr-only"> sự kiện cả ngày</span></span>}
      {detailed && event.url && <ExternalLink aria-hidden="true" className="size-4 shrink-0 opacity-75" />}
    </>
  );
  return event.url
    ? <a href={event.url} target="_blank" rel="noreferrer" className={className} style={style}>{content}</a>
    : <div className={className} style={style}>{content}</div>;
}
