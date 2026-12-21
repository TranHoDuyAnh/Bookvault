import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { CashLedgerDay, FinancialCashSnapshot } from '../types/financialCashflow.ts';
import type { FinancialPlanSnapshot } from '../types/financialPlanner.ts';
import type { MoneyEntry } from '../types/money.ts';
import { calculateCashflow, scheduledOccurrences, shiftCashDay } from './financialCashflow.ts';
import { debtPeriodPlan, debtPrincipal, forecastDebt, forecastDebtCash, DEFAULT_FINANCIAL_PLAN } from './financialPlanner.ts';

const ZERO = BigInt(0);
export const MAX_SIMULATION_DAYS = 365;
export const BASE_CASH_DAYS = 90;

type Purchase = { amount: number; date: string; fromDebtBudget: boolean };
type SimulationInput = { cash: FinancialCashSnapshot; plan: FinancialPlanSnapshot; laterEntries: MoneyEntry[]; days: number };

export function simulationDays(today: string, purchaseOn: string, targetOn: string) {
  const origin = parseISO(today);
  const throughPurchase = differenceInCalendarDays(parseISO(purchaseOn), origin) + 31;
  const throughTarget = differenceInCalendarDays(parseISO(targetOn), origin) + 1;
  return Math.min(MAX_SIMULATION_DAYS, Math.max(BASE_CASH_DAYS, throughPurchase, throughTarget));
}

function extendLedger(daily: CashLedgerDay[], later: MoneyEntry[]) {
  const aggregate = new Map(daily.map(({ entry_date, income, expense }) =>
    [entry_date, { income: BigInt(income), expense: BigInt(expense) }]));
  for (const entry of later) {
    if (!aggregate.has(entry.entry_date)) aggregate.set(entry.entry_date, { income: ZERO, expense: ZERO });
    const totals = aggregate.get(entry.entry_date)!;
    if (entry.kind === 'INCOME') totals.income += BigInt(entry.amount);
    else totals.expense += BigInt(entry.amount);
  }
  return [...aggregate].map(([entry_date, values]) =>
    ({ entry_date, income: values.income.toString(), expense: values.expense.toString() }));
}

export function comparePurchasePlans(input: SimulationInput, amount: number, purchaseOn: string, fromDebtBudget: boolean) {
  const { cash, plan, laterEntries, days } = input;
  const settings = plan.settings ?? DEFAULT_FINANCIAL_PLAN;
  const endOn = shiftCashDay(cash.today, days - 1);
  const occurrences = scheduledOccurrences(cash.rules, cash.events, endOn);
  const debtCash = forecastDebtCash(plan.debts, plan.payments, cash.today, endOn);
  const expectedDebt = forecastDebt(plan.debts, plan.payments, cash.today, settings);
  const daily = extendLedger(cash.daily, laterEntries);

  function run(purchase?: Purchase) {
    const withPurchase = purchase ? addPurchase(daily, purchase) : daily;
    const scheduled = calculateCashflow({ ...cash, daily: withPurchase }, occurrences, debtCash, days);
    const withoutDebt = calculateCashflow({ ...cash, daily: withPurchase }, occurrences, [], days);
    const debt = simulateRepayments(plan, withoutDebt.rows, cash.today, endOn, purchase);
    return {
      firstShortage: scheduled.firstShortage, lowest: scheduled.lowest,
      openingKnown: cash.opening_today !== null, debt,
    };
  }

  function simulateRepayments(
    data: FinancialPlanSnapshot, rows: ReturnType<typeof calculateCashflow>['rows'],
    today: string, end: string, purchase?: Purchase,
  ) {
    const principal = new Map(data.debts.map((debt) => [debt.id, debtPrincipal(debt, data.payments)]));
    const owed = [...principal.values()].reduce((sum, value) => sum + value, 0);
    if (!owed) return { status: data.debts.length ? 'settled' : 'empty', remainingAtGoal: ZERO, payoffOn: null } as const;
    if (settings.target_on < today) return { status: 'past', remainingAtGoal: null, payoffOn: null } as const;
    if (!rows.length || rows[0].balance === null || expectedDebt.missing.length) return { status: 'unknown', remainingAtGoal: null, payoffOn: null } as const;

    const charges = new Map<string, number>();
    const periods = new Map<string, { debtId: string; minimum: number; cash: number; charge: number; due: string }[]>();
    for (const entry of data.debts) {
      if (!principal.get(entry.id)) continue;
      for (const period of debtPeriodPlan(entry, data.payments, today, end)) {
        const group = periods.get(period.date) ?? [];
        group.push({ ...period, debtId: entry.id, charge: period.charge ?? 0 });
        periods.set(period.date, group);
      }
    }

    let spent = ZERO;
    let payoffOn: string | null = null;
    let remainingAtGoal: bigint | null = settings.target_on <= end ? BigInt(owed) : null;
    const paidByMonth = new Map<string, bigint>();
    for (const payment of data.payments) {
      const month = payment.paid_on.slice(0, 7);
      paidByMonth.set(month, (paidByMonth.get(month) ?? ZERO) + BigInt(payment.principal + payment.charge));
    }
    const scheduledByMonth = new Map(expectedDebt.monthlyTotals.map(({ month, amount: total }) => [month, BigInt(total)]));
    const purchaseMonth = purchase?.date.slice(0, 7);

    for (const row of rows) {
      const month = row.day.slice(0, 7);
      const monthly = paidByMonth.get(month) ?? ZERO;
      const baseCap = settings.monthly_debt_budget === null ? null : BigInt(settings.monthly_debt_budget);
      const cap = purchase?.fromDebtBudget && purchaseMonth === month
        ? (baseCap ?? scheduledByMonth.get(month) ?? ZERO) - BigInt(purchase.amount)
        : baseCap;
      const available = (row.balance ?? ZERO) - spent;
      const room = cap === null || cap - monthly > available ? available : cap - monthly;
      let usable = room > ZERO ? room : ZERO;
      const day = (periods.get(row.day) ?? []).sort((a, b) => a.due.localeCompare(b.due));

      function repay(debtId: string, limit: number) {
        const principalLeft = principal.get(debtId) ?? 0;
        const chargeLeft = charges.get(debtId) ?? 0;
        const max = BigInt(Math.min(limit, principalLeft + chargeLeft));
        const value = usable < max ? usable : max;
        const pay = Number(value);
        const fee = Math.min(chargeLeft, pay);
        charges.set(debtId, chargeLeft - fee);
        principal.set(debtId, principalLeft - (pay - fee));
        usable -= value;
        spent += value;
        paidByMonth.set(month, (paidByMonth.get(month) ?? ZERO) + value);
      }

      const extra: { debtId: string; limit: number }[] = [];
      for (const period of day) {
        if (!principal.get(period.debtId) && !charges.get(period.debtId)) continue;
        const arrears = charges.get(period.debtId) ?? 0;
        if (principal.get(period.debtId)) charges.set(period.debtId, arrears + period.charge);
        repay(period.debtId, period.minimum + arrears);
        extra.push({ debtId: period.debtId, limit: period.cash - period.minimum });
      }
      for (const period of extra) repay(period.debtId, period.limit);

      const remaining = [...principal.values()].reduce((total, value) => total + BigInt(value), ZERO)
        + [...charges.values()].reduce((total, value) => total + BigInt(value), ZERO);
      if (remainingAtGoal !== null && row.day <= settings.target_on) remainingAtGoal = remaining;
      if (remaining === ZERO) {
        payoffOn = row.day;
        if (row.day <= settings.target_on) remainingAtGoal = ZERO;
        break;
      }
    }

    return { status: 'projected', remainingAtGoal, payoffOn } as const;
  }

  return {
    baseline: run(),
    now: run({ amount, date: cash.today, fromDebtBudget }),
    later: run({ amount, date: purchaseOn, fromDebtBudget }),
    endOn, targetOn: settings.target_on,
    hasUnknownFees: expectedDebt.missing.length > 0,
  };
}

function addPurchase(daily: CashLedgerDay[], purchase: Purchase) {
  const onDate = daily.find(({ entry_date }) => entry_date === purchase.date);
  return [
    ...daily.filter(({ entry_date }) => entry_date !== purchase.date),
    { entry_date: purchase.date, income: onDate?.income ?? '0',
      expense: (BigInt(onDate?.expense ?? '0') + BigInt(purchase.amount)).toString() },
  ];
}
