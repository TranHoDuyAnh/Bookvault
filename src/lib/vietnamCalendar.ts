import { getLunarDate, getSolarDate } from 'vietnamese-lunar';
import { format, isValid, parseISO } from 'date-fns';

const vietnamDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function vietnamDateKey(instant = new Date()): string {
  return vietnamDate.format(instant);
}

export interface LunarFields {
  day: number;
  month: number;
  year: number;
  leap: boolean;
}

export function vietnamLunarDate(iso: string): LunarFields | null {
  const parsed = parseISO(iso);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !isValid(parsed)) return null;
  const [year, month, day] = iso.split('-').map(Number);
  const lunar = getLunarDate(day, month, year);
  if (!lunar.date) return null;
  return { day: lunar.date, month: lunar.month, year: lunar.year, leap: lunar.isLeap };
}

export function vietnamSolarDate(lunar: LunarFields): string | null {
  if (![lunar.day, lunar.month, lunar.year].every(Number.isInteger)) return null;
  if (lunar.day < 1 || lunar.day > 30 || lunar.month < 1 || lunar.month > 12) return null;
  const solar = getSolarDate(lunar.day, lunar.month, lunar.year, lunar.leap);
  if (!solar) return null;
  return `${solar.year}-${String(solar.month).padStart(2, '0')}-${String(solar.day).padStart(2, '0')}`;
}

export function formatLunarFields(lunar: LunarFields, full = false): string {
  return `${lunar.day}/${lunar.month}${lunar.leap ? ' nhuận' : ''}${full ? `/${lunar.year}` : ''} âm lịch`;
}

export function calendarDateLabel(iso: string): string {
  return format(parseISO(iso), 'dd/MM/yyyy');
}
