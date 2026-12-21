import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import type { MoneyEntry } from '../types/money.ts';

const ZERO = BigInt(0);
const compactVnd = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });

export type MoneyChartGrain = 'week' | 'day';

export interface MoneyChartPeriod {
  start: string;
  end: string;
  income: bigint;
  expense: bigint;
}

export function groupMoneyPeriods(entries: MoneyEntry[], first: string, last: string, grain: MoneyChartGrain): MoneyChartPeriod[] {
  const byDay = new Map<string, MoneyChartPeriod>();
  for (let date = parseISO(first); format(date, 'yyyy-MM-dd') <= last; date = addDays(date, 1)) {
    const day = format(date, 'yyyy-MM-dd');
    byDay.set(day, { start: day, end: day, income: ZERO, expense: ZERO });
    if (day === last) break;
  }
  for (const entry of entries) {
    const day = byDay.get(entry.entry_date);
    if (!day) continue;
    if (entry.kind === 'INCOME') day.income += BigInt(entry.amount);
    else day.expense += BigInt(entry.amount);
  }
  if (grain === 'day') return [...byDay.values()];

  const weeks = new Map<string, MoneyChartPeriod>();
  for (const day of byDay.values()) {
    const monday = format(startOfWeek(parseISO(day.start), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const week = weeks.get(monday);
    if (week) {
      week.end = day.end;
      week.income += day.income;
      week.expense += day.expense;
    } else {
      weeks.set(monday, { ...day });
    }
  }
  return [...weeks.values()];
}

export function moneyChartScale(values: number[]) {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  if (min === max) return { lower: -1000, upper: 1000, ticks: [-1000, 0, 1000] };
  const estimatedStep = Math.max(1, (max - min) / 4);
  const factor = 10 ** Math.floor(Math.log10(estimatedStep));
  const step = ([1, 2, 5, 10].find((size) => size * factor >= estimatedStep) ?? 10) * factor;
  const lower = Math.floor(min / step) * step;
  const upper = Math.ceil(max / step) * step;
  const steps = Math.round((upper - lower) / step);
  return { lower, upper, ticks: Array.from({ length: steps + 1 }, (_, index) => lower + index * step) };
}

export function moneyChartAxisLabel(value: number) {
  return value === 0 ? '0 ₫' : compactVnd.format(value);
}

export function moneyChartDate(iso: string) {
  return `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
}

export function moneyChartPeriodLabel(period: MoneyChartPeriod, grain: MoneyChartGrain) {
  if (grain === 'day') return moneyChartDate(period.start);
  return period.start === period.end ? moneyChartDate(period.start) : `${Number(period.start.slice(8, 10))}–${moneyChartDate(period.end)}`;
}
