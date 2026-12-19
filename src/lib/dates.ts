import { addDays, differenceInCalendarDays, endOfMonth, format, getDaysInMonth, isValid, parseISO, startOfDay, startOfMonth, startOfWeek } from 'date-fns';
import { getLeapMonth, getLunarMonthDays } from 'vietnamese-lunar';
import { vietnamLunarDate, vietnamSolarDate } from './vietnamCalendar.ts';
import type { DateCategory, ImportantDate } from '../types/database.ts';

export const DATE_CATEGORIES: Record<DateCategory, string> = {
  BIRTHDAY: 'Sinh nhật', ANNIVERSARY: 'Kỷ niệm', REMINDER: 'Nhắc nhở', HOLIDAY: 'Ngày lễ', OTHER: 'Khác',
};

type DateSchedule = Pick<ImportantDate, 'event_date' | 'is_recurring' | 'calendar_system' | 'reminder_days_before' | 'reminder_enabled'>;

export interface DateOccurrence {
  date: string;
  days: number;
  years: number;
  reminderDate: string | null;
}

export function getDateOccurrence(entry: DateSchedule, today: Date): DateOccurrence | null {
  const anchorKey = entry.event_date.slice(0, 10);
  const anchor = parseISO(anchorKey);
  if (!isValid(anchor)) return null;
  const civilToday = startOfDay(today);
  let target = anchor;
  let years = 0;
  if (entry.is_recurring && target < civilToday) {
    if (entry.calendar_system === 'LUNAR') {
      const lunar = vietnamLunarDate(anchorKey);
      const current = vietnamLunarDate(format(civilToday, 'yyyy-MM-dd'));
      if (!lunar || !current) return null;
      let found = false;
      for (const year of [current.year, current.year + 1]) {
        const leap = lunar.leap && getLeapMonth(year) === lunar.month;
        const length = getLunarMonthDays(lunar.month, year, leap);
        if (!length) continue;
        const candidate = vietnamSolarDate({ ...lunar, year, leap, day: Math.min(length, lunar.day) });
        if (!candidate) continue;
        const date = parseISO(candidate);
        if (date < civilToday) continue;
        target = date;
        years = year - lunar.year;
        found = true;
        break;
      }
      if (!found) return null;
    } else {
      let year = civilToday.getFullYear();
      const month = anchor.getMonth();
      const day = anchor.getDate();
      const makeDate = (y: number) => new Date(y, month, Math.min(day, getDaysInMonth(new Date(y, month, 1))));
      target = makeDate(year);
      if (target < civilToday) target = makeDate(++year);
      years = year - anchor.getFullYear();
    }
  }
  const lead = Math.max(0, entry.reminder_days_before ?? 7);
  return {
    date: format(target, 'yyyy-MM-dd'),
    days: differenceInCalendarDays(target, civilToday),
    years,
    reminderDate: entry.reminder_enabled === false ? null : format(addDays(target, -lead), 'yyyy-MM-dd'),
  };
}

export function daysUntilOccurrence(eventDate: string, isRecurring: boolean, today: Date = new Date()): number | null {
  return getDateOccurrence({ event_date: eventDate, is_recurring: isRecurring, reminder_days_before: 0 }, today)?.days ?? null;
}

export function dateAgenda(entries: ImportantDate[], today: Date) {
  return entries.flatMap((entry) => {
    const occurrence = getDateOccurrence(entry, today);
    return occurrence ? [{ entry, ...occurrence }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date) || a.entry.title.localeCompare(b.entry.title, 'vi'));
}

export function importantDateReminders(entries: ImportantDate[], today: Date, delivery: 'push' | 'bell') {
  const todayKey = format(today, 'yyyy-MM-dd');
  return dateAgenda(entries, today).filter((occurrence) =>
    occurrence.reminderDate !== null && occurrence.days >= 0 && (
      delivery === 'push'
        ? occurrence.days === 0 || occurrence.reminderDate === todayKey
        : occurrence.reminderDate <= todayKey
    )
  );
}

export function buildMonthCalendar(month: string) {
  const start = startOfMonth(parseISO(month));
  const end = endOfMonth(start);
  const gridStart = startOfWeek(start, { weekStartsOn: 1 });
  const weeks = Math.ceil((differenceInCalendarDays(end, gridStart) + 1) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, index) => format(addDays(gridStart, index), 'yyyy-MM-dd'));
  return { cells, first: format(start, 'yyyy-MM-dd'), last: format(end, 'yyyy-MM-dd') };
}

export function formatDaysLabel(days: number): string {
  if (days < 0) return `Quá ${Math.abs(days)} ngày`;
  if (days === 0) return 'Hôm nay';
  if (days === 1) return 'Ngày mai';
  return `Còn ${days} ngày`;
}
