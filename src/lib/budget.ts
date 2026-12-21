import { addDays, addMonths, format, parseISO, startOfWeek } from 'date-fns';
import type { BudgetFund, BudgetSnapshot } from '../types/budget.ts';

export const BUDGET_TEMPLATE_MONTH = '2027-01';

export function budgetMonth(date: string) {
  const month = date.slice(0, 7);
  if (date.slice(8) >= '05' || month === '1900-01') return month;
  return format(addMonths(parseISO(`${month}-05`), -1), 'yyyy-MM');
}

export function budgetPeriod(month: string) {
  const start = `${month}-05`;
  const next = addMonths(parseISO(start), 1);
  const end = next.getFullYear() > 9999 ? '9999-12-31' : format(addDays(next, -1), 'yyyy-MM-dd');
  return { start, end };
}

export function summarizeBudgetFunds(snapshot: BudgetSnapshot, funds: BudgetFund[]) {
  const transfer = BigInt(snapshot.plan?.savings_transfer ?? 0);
  return funds.map((fund) => {
    const allocated = BigInt(snapshot.plan?.allocations[fund.id] ?? 0);
    const adjusted = allocated + (fund.id === 'SAVINGS' ? transfer : fund.id === 'LIVING' ? -transfer : BigInt(0));
    const spent = BigInt(snapshot.spent[fund.id] ?? '0');
    return { ...fund, allocated, adjusted, spent, remaining: adjusted - spent };
  });
}

export function budgetWeekStart(date: string) {
  return format(startOfWeek(parseISO(date), { weekStartsOn: 1 }), 'yyyy-MM-dd');
}

export function budgetWeekDates(start: string, offset = 0) {
  const first = addDays(parseISO(start), offset * 7);
  return { start: format(first, 'yyyy-MM-dd'), end: format(addDays(first, 6), 'yyyy-MM-dd') };
}

export function visibleBudgetWeek(start: string, hidden: ReadonlySet<string>, direction: -1 | 1) {
  let candidate = start;
  while (candidate.length === 10 && candidate >= '1900-01-01' && candidate <= '9999-12-27') {
    if (!hidden.has(candidate)) return candidate;
    candidate = budgetWeekDates(candidate, direction).start;
  }
  return null;
}

export function budgetWeekCycles(start: string, end: string) {
  const first = budgetPeriod(budgetMonth(start)).start;
  const last = budgetPeriod(budgetMonth(end)).start;
  return first === last ? [first] : [first, last];
}
