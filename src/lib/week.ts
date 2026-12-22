import { addDays, format, parseISO, startOfWeek } from 'date-fns';

export interface WeekRange {
  /** Monday and Sunday of the week being reviewed. */
  from: string;
  to: string;
  /** Last day that has happened: today for the running week. */
  end: string;
  /** The same number of days one week earlier, so a half-finished week compares fairly. */
  previousFrom: string;
  previousEnd: string;
}

const shift = (date: string, days: number) => format(addDays(parseISO(date), days), 'yyyy-MM-dd');

export function weekRange(today: string, weeksBack = 0): WeekRange {
  const from = shift(format(startOfWeek(parseISO(today), { weekStartsOn: 1 }), 'yyyy-MM-dd'), -7 * weeksBack);
  const to = shift(from, 6);
  const end = to < today ? to : today;
  return { from, to, end, previousFrom: shift(from, -7), previousEnd: shift(end, -7) };
}

/** Works for plain dates and timestamps that start with the civil date. */
export function between(date: string | null | undefined, from: string, to: string) {
  const day = date?.slice(0, 10);
  return !!day && day >= from && day <= to;
}

/**
 * Days ticked on a reading habit in Nhịp sống: any habit whose name has the word "đọc".
 * Returns null when there is no such habit.
 */
export function readingDays(
  habits: { id: string; title: string }[],
  logs: { habit_id: string; log_date: string; status: string }[],
  from: string,
  to: string,
): number | null {
  const ids = new Set(habits
    .filter(({ title }) => title.normalize('NFC').toLocaleLowerCase('vi').split(/\s+/).includes('đọc'))
    .map(({ id }) => id));
  if (!ids.size) return null;
  return new Set(logs
    .filter((log) => ids.has(log.habit_id) && log.status === 'DONE' && between(log.log_date, from, to))
    .map((log) => log.log_date)).size;
}
