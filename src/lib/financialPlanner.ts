import { addMonths, format, parseISO } from 'date-fns';
import type { DebtPayment, FinancialPlanSettings, MoneyDebt } from '../types/financialPlanner.ts';
import { parseMoneyAmount } from './money.ts';

export const DEFAULT_FINANCIAL_PLAN: FinancialPlanSettings = { target_on: '2027-04-30', monthly_debt_budget: null };

export function optionalPlanAmount(value: string): number | null {
  return /^0+$/.test(value.trim()) ? 0 : parseMoneyAmount(value);
}

export function debtDueDate(firstDue: string, month: number) {
  return format(addMonths(parseISO(firstDue), month), 'yyyy-MM-dd');
}

export function debtPrincipal(debt: MoneyDebt, payments: DebtPayment[]) {
  return Math.max(0, debt.opening_principal - payments.reduce((sum, payment) =>
    payment.debt_id === debt.id ? sum + payment.principal : sum, 0));
}

function groupDebtPeriods(payments: DebtPayment[]) {
  const periods = new Map<string, { principal: number; charge: number }>();
  for (const { due_on, principal, charge } of payments) {
    const previous = periods.get(due_on);
    periods.set(due_on, { principal: principal + (previous?.principal ?? 0), charge: charge + (previous?.charge ?? 0) });
  }
  return periods;
}

export function debtInstallments(debt: MoneyDebt, payments: DebtPayment[], today: string) {
  const remaining = debtPrincipal(debt, payments);
  if (!remaining) return [];
  const paid = groupDebtPeriods(payments.filter(({ debt_id }) => debt_id === debt.id));
  const installments: { dueOn: string; paid: number; remainingMinimum: number; overdue: boolean }[] = [];
  for (let index = 0; installments.length < 6; index++) {
    const date = debtDueDate(debt.first_due_on, index);
    if (date > '9999-12-31' || date.length !== 10) break;
    const period = paid.get(date);
    const amountPaid = (period?.principal ?? 0) + (period?.charge ?? 0);
    const unpaidCharge = Math.max(0, (debt.estimated_charge ?? debt.minimum_payment) - (period?.charge ?? 0));
    const minimumLeft = Math.min(debt.minimum_payment - amountPaid, remaining + unpaidCharge);
    if (minimumLeft <= 0) continue;
    installments.push({ dueOn: date, paid: amountPaid, remainingMinimum: minimumLeft, overdue: date < today });
  }
  return installments;
}

export function* debtPeriodPlan(debt: MoneyDebt, payments: DebtPayment[], today: string, horizon: string) {
  const paid = groupDebtPeriods(payments.filter(({ debt_id }) => debt_id === debt.id));
  const charge = debt.estimated_charge;
  for (let index = 0; ; index++) {
    const due = debtDueDate(debt.first_due_on, index);
    if (due > horizon || due.length !== 10) return;
    const date = due < today ? today : due;
    const actual = paid.get(due);
    const paidCash = (actual?.principal ?? 0) + (actual?.charge ?? 0);
    const minimum = Math.max(0, debt.minimum_payment - paidCash);
    const cash = charge === null || due < today ? minimum : Math.max(0, debt.planned_payment - paidCash);
    yield { date, due, minimum, cash, charge: charge === null ? null : Math.max(0, charge - (actual?.charge ?? 0)) };
  }
}

function* debtProjection(debt: MoneyDebt, payments: DebtPayment[], today: string, horizon: string) {
  let balance = debtPrincipal(debt, payments);
  for (const { date, cash, charge } of debtPeriodPlan(debt, payments, today, horizon)) {
    if (balance === 0) return;
    const fee = charge === null ? cash : Math.min(cash, charge);
    const principal = Math.min(balance, cash - fee);
    balance -= principal;
    yield { date, balance, amount: fee + principal };
  }
}

export function forecastDebtCash(debts: MoneyDebt[], payments: DebtPayment[], today: string, endOn: string) {
  const rows: { date: string; amount: number; name: string; minimumOnly: boolean }[] = [];
  for (const debt of debts) {
    if (debt.balance_on > today) continue;
    for (const planned of debtProjection(debt, payments, today, endOn)) {
      if (planned.amount > 0) rows.push({ date: planned.date, amount: planned.amount, name: debt.name, minimumOnly: debt.estimated_charge === null });
    }
  }
  return rows;
}

export function forecastDebt(debts: MoneyDebt[], payments: DebtPayment[], today: string, settings: FinancialPlanSettings) {
  const outstanding = debts.map((debt) => ({ debt, remaining: debtPrincipal(debt, payments) })).filter(({ remaining }) => remaining > 0);
  const total = outstanding.reduce((sum, { remaining }) => sum + remaining, 0);
  const missing = outstanding.filter(({ debt }) => debt.estimated_charge === null || debt.balance_on > today).map(({ debt }) => debt.name);
  const horizon = debtDueDate(today, 240);
  const monthly = new Map<string, number>();
  const addCash = (date: string, amount: number) => {
    const month = date.slice(0, 7);
    if (month >= today.slice(0, 7) && amount > 0) monthly.set(month, (monthly.get(month) ?? 0) + amount);
  };
  for (const payment of payments) addCash(payment.paid_on, payment.principal + payment.charge);

  let payoffOn = '';
  let allSettled = true;
  let remainingAtTarget = settings.target_on <= horizon && !missing.length ? 0 : null;
  if (settings.target_on < today && remainingAtTarget !== null) {
    remainingAtTarget = debts.some(({ balance_on }) => balance_on > settings.target_on)
      ? null
      : debts.reduce((sum, debt) => sum + debtPrincipal(debt, payments.filter(({ paid_on }) => paid_on <= settings.target_on)), 0);
  }

  for (const { debt, remaining: opening } of outstanding) {
    let balance = opening;
    let targetBalance = opening;
    if (debt.estimated_charge === null || debt.balance_on > today) { allSettled = false; continue; }
    for (const { date, balance: projected, amount } of debtProjection(debt, payments, today, horizon)) {
      balance = projected;
      if (date <= settings.target_on) targetBalance = balance;
      addCash(date, amount);
      if (balance === 0 && date > payoffOn) payoffOn = date;
    }
    if (balance > 0) allSettled = false;
    if (remainingAtTarget !== null && settings.target_on >= today) remainingAtTarget += targetBalance;
  }

  const monthlyTotals = [...monthly].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount }));
  const budget = settings.monthly_debt_budget;
  const budgetMiss = budget === null ? undefined : monthlyTotals.find(({ amount }) => amount > budget);
  return {
    total, missing, remainingAtTarget, payoffOn: allSettled && payoffOn ? payoffOn : null,
    budgetGap: budgetMiss && budget !== null ? { month: budgetMiss.month, amount: budgetMiss.amount - budget } : null,
    monthlyTotals,
  };
}
