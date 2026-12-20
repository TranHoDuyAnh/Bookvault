import { addDays, addMonths, format, parseISO } from 'date-fns';
import type { FinancialCashSnapshot, ScheduleEvent, ScheduleRule } from '../types/financialCashflow.ts';
import { optionalPlanAmount } from './financialPlanner.ts';

const ZERO = BigInt(0);

export const BUDGET_PERIOD_LABELS = { DAY: 'Ngày', WEEK: 'Tuần', MONTH: 'Tháng' } as const;
export const SCHEDULE_CADENCES = { WEEK: 'Hằng tuần', MONTH: 'Hằng tháng', YEAR: 'Hằng năm' } as const;

export function shiftCashDay(on: string, count: number) {
  return format(addDays(parseISO(on), count), 'yyyy-MM-dd');
}

export function parseOpeningCash(input: string) {
  const text = input.trim();
  const magnitude = optionalPlanAmount(text.replace(/^-/, ''));
  return magnitude === null ? null : text.startsWith('-') ? -magnitude : magnitude;
}

export interface ScheduledOccurrence {
  rule: ScheduleRule;
  dueOn: string;
}

export function scheduledOccurrences(rules: ScheduleRule[], events: ScheduleEvent[], until: string): ScheduledOccurrence[] {
  const resolved = new Set(events.map((event) => `${event.rule_id}:${event.due_on}`));
  const rows: ScheduledOccurrence[] = [];
  for (const rule of rules) {
    const start = parseISO(rule.start_on);
    const end = rule.end_on && rule.end_on < until ? rule.end_on : until;
    for (let index = 0; ; index++) {
      const due = rule.cadence === 'WEEK' ? addDays(start, index * 7)
        : addMonths(start, index * (rule.cadence === 'YEAR' ? 12 : 1));
      const dueOn = format(due, 'yyyy-MM-dd');
      if (dueOn.length !== 10 || dueOn > end) break;
      if (!resolved.has(`${rule.id}:${dueOn}`)) rows.push({ rule, dueOn });
    }
  }
  return rows.sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.rule.name.localeCompare(b.rule.name, 'vi'));
}

type DebtCash = { date: string; amount: number; minimumOnly: boolean };
type CashParts = { income: bigint; expense: bigint; plannedIncome: bigint; plannedExpense: bigint; plannedDebt: bigint };

export function calculateCashflow(
  snapshot: Pick<FinancialCashSnapshot, 'today' | 'opening_today' | 'daily'>,
  occurrences: ScheduledOccurrence[], debt: DebtCash[], days: number,
) {
  const actualByDay = new Map(snapshot.daily.map((item) => [item.entry_date, item]));
  const projected = new Map<string, CashParts>();
  const forDay = (day: string) => {
    const existing = projected.get(day);
    if (existing) return existing;
    const totals = { income: ZERO, expense: ZERO, plannedIncome: ZERO, plannedExpense: ZERO, plannedDebt: ZERO };
    projected.set(day, totals);
    return totals;
  };
  for (const { rule, dueOn } of occurrences) {
    if (rule.kind === 'INCOME') {
      if (dueOn >= snapshot.today) forDay(dueOn).plannedIncome += BigInt(rule.amount);
    } else {
      forDay(dueOn < snapshot.today ? snapshot.today : dueOn).plannedExpense += BigInt(rule.amount);
    }
  }
  for (const payment of debt) forDay(payment.date).plannedDebt += BigInt(payment.amount);

  let balance = snapshot.opening_today === null ? null : BigInt(snapshot.opening_today);
  const rows = Array.from({ length: days }, (_, index) => {
    const day = shiftCashDay(snapshot.today, index);
    const actual = actualByDay.get(day);
    const totals = forDay(day);
    totals.income = BigInt(actual?.income ?? '0');
    totals.expense = BigInt(actual?.expense ?? '0');
    if (balance !== null) balance += totals.income + totals.plannedIncome - totals.expense - totals.plannedExpense - totals.plannedDebt;
    return { day, ...totals, balance };
  });
  const firstShortage = rows.find(({ balance }) => balance !== null && balance < ZERO);
  const lowest = rows.reduce<(typeof rows)[number] | undefined>((minimum, row) =>
    row.balance !== null && (!minimum || (minimum.balance !== null && row.balance < minimum.balance)) ? row : minimum, undefined);
  return { rows, firstShortage, lowest, closing: balance };
}
