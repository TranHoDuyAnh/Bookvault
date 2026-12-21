import { addDays, addMonths, format, parseISO } from 'date-fns';
import { BUDGET_FUNDS, type BudgetSnapshot } from '../types/budget.ts';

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

export function summarizeBudgetFunds(snapshot: BudgetSnapshot) {
  const transfer = BigInt(snapshot.plan?.savings_transfer ?? 0);
  return BUDGET_FUNDS.map((fund) => {
    const allocated = BigInt(snapshot.plan?.[fund.amountField] ?? 0);
    const adjusted = allocated + (fund.id === 'SAVINGS' ? transfer : fund.id === 'LIVING' ? -transfer : BigInt(0));
    const spent = BigInt(snapshot.spent[fund.id] ?? '0');
    return { ...fund, allocated, adjusted, spent, remaining: adjusted - spent };
  });
}

export function budgetWeeks(month: string, livingBudget: number, spent: string[]) {
  const { start, end } = budgetPeriod(month);
  const first = parseISO(start);
  const base = Math.floor(livingBudget / 5);
  const extra = livingBudget % 5;
  return Array.from({ length: 5 }, (_, index) => {
    const firstDay = addDays(first, 7 * index);
    const lastDay = addDays(firstDay, 6);
    const startsOn = firstDay.getFullYear() > 9999 ? null : format(firstDay, 'yyyy-MM-dd');
    const endsOn = lastDay.getFullYear() > 9999 ? end : format(lastDay, 'yyyy-MM-dd');
    const limit = base + (index < extra ? 1 : 0);
    return {
      number: index + 1, start: startsOn && startsOn <= end ? startsOn : null, end: endsOn < end ? endsOn : end,
      limit, spent: BigInt(spent[index] ?? '0'),
    };
  });
}
