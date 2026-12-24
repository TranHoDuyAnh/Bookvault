import { addDays, format, isValid, parseISO } from 'date-fns';

export const CALENDAR_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export type CalendarConnection = 'unavailable' | 'disconnected' | 'connected' | 'reconnect';

export interface CalendarEvent {
  id: string;
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  url: string | null;
  color?: { background: string; foreground: string };
}

export function calendarDay(date: string) {
  return new Date(`${date}T00:00:00+07:00`);
}

export function calendarRange(month: string | null) {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return null;
  const first = parseISO(`${month}-01`);
  if (!isValid(first) || first.getFullYear() < 1900 || first.getFullYear() > 9998) return null;
  // Pad for all-day events, whose API bounds are evaluated in the calendar's own timezone.
  return {
    timeMin: calendarDay(format(addDays(first, -1), 'yyyy-MM-dd')).toISOString(),
    timeMax: calendarDay(format(addDays(new Date(first.getFullYear(), first.getMonth() + 1, 1), 1), 'yyyy-MM-dd')).toISOString(),
  };
}

export function eventsOnDay(events: CalendarEvent[], day: string) {
  const start = calendarDay(day).getTime();
  const end = start + 86_400_000;
  return events.filter((event) => event.allDay
    ? event.start <= day && event.end > day
    : Date.parse(event.start) < end && Math.max(Date.parse(event.end), Date.parse(event.start) + 1) > start
  ).sort((a, b) => Number(b.allDay) - Number(a.allDay)
    || (a.allDay ? a.start.localeCompare(b.start) : Date.parse(a.start) - Date.parse(b.start))
    || a.title.localeCompare(b.title, 'vi'));
}

export function calendarNowAndNext(agenda: CalendarEvent[], now: number) {
  const allDay = agenda.filter((event) => event.allDay);
  const slots = agenda.filter((event) => {
    if (event.allDay) return false;
    const start = Date.parse(event.start);
    return start >= now || Date.parse(event.end) > now;
  }).slice(0, 2).map((event) => ({
    event,
    active: Date.parse(event.start) <= now && now < Date.parse(event.end),
  }));
  return { allDay, slots };
}

const eventTime = new Intl.DateTimeFormat('vi-VN', {
  timeZone: CALENDAR_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function calendarEventTime(event: CalendarEvent, day: string) {
  if (event.allDay) return 'Cả ngày';
  const start = calendarDay(day).getTime();
  const end = start + 86_400_000;
  const from = Date.parse(event.start);
  const to = Date.parse(event.end);
  const fromLabel = from < start ? '00:00' : eventTime.format(from);
  if (to <= from) return fromLabel;
  return `${fromLabel} – ${to >= end ? '24:00' : eventTime.format(to)}`;
}
