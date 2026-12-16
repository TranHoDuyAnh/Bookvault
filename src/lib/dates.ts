import { differenceInCalendarDays, isValid, parseISO, startOfDay } from 'date-fns';

/**
 * Days from `today` until the next time an event happens.
 * Recurring events repeat every year; one-off events return a negative number once past.
 * Returns null for an unparseable date.
 */
export function daysUntilOccurrence(
  eventDate: string,
  isRecurring: boolean,
  today: Date = new Date()
): number | null {
  const raw = parseISO(eventDate);
  if (!isValid(raw)) return null;

  const todayStart = startOfDay(today);

  if (!isRecurring) {
    return differenceInCalendarDays(startOfDay(raw), todayStart);
  }

  let target = new Date(todayStart.getFullYear(), raw.getMonth(), raw.getDate());
  if (target < todayStart) {
    target = new Date(todayStart.getFullYear() + 1, raw.getMonth(), raw.getDate());
  }
  return differenceInCalendarDays(target, todayStart);
}

export function formatDaysLabel(days: number): string {
  if (days < 0) return `Quá ${Math.abs(days)} ngày`;
  if (days === 0) return 'Hôm nay';
  if (days === 1) return 'Ngày mai';
  return `Còn ${days} ngày`;
}
