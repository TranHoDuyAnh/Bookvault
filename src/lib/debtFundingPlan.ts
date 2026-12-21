import { addMonths, format, getDaysInMonth, parseISO, setDate, startOfMonth } from 'date-fns';
import { getDebtInstallments } from './debtInstallments.ts';

type ScheduledDebt = Parameters<typeof getDebtInstallments>[0];

export interface DebtTiming {
  statement_day: number;
  card_due_day: number;
  payday: number;
}

export const DEFAULT_DEBT_TIMING: DebtTiming = { statement_day: 20, card_due_day: 5, payday: 5 };

interface FundingAmounts {
  due: bigint;
  fromFund: bigint;
  topUp: bigint;
  firstTopUpOn: string | null;
}

export interface DebtPayday extends FundingAmounts {
  payday: string;
  dueOnPayday: bigint;
}

const zero = BigInt(0);

function fundingAmounts(): FundingAmounts {
  return { due: zero, fromFund: zero, topUp: zero, firstTopUpOn: null };
}

export function debtCalendarDay(anchor: string, day: number, offset = 0) {
  const month = addMonths(startOfMonth(parseISO(anchor)), offset);
  return format(setDate(month, Math.min(day, getDaysInMonth(month))), 'yyyy-MM-dd');
}

export function getCardPaymentWindow(today: string, timing: DebtTiming) {
  const currentStatement = debtCalendarDay(today, timing.statement_day);
  const previousOrCurrent = currentStatement <= today ? currentStatement : debtCalendarDay(today, timing.statement_day, -1);
  const previousDue = debtCalendarDay(previousOrCurrent, timing.card_due_day, 1);
  const opensOn = previousDue >= today ? previousOrCurrent : debtCalendarDay(previousOrCurrent, timing.statement_day, 1);
  return { opensOn, closesOn: debtCalendarDay(opensOn, timing.card_due_day, 1) };
}

function monthNumber(date: string) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
}

export function getDebtFundingPlan(debts: ScheduledDebt[], fund: bigint, today: string, timing = DEFAULT_DEBT_TIMING) {
  const salaryThisMonth = debtCalendarDay(today, timing.payday);
  const nextPayday = salaryThisMonth >= today ? salaryThisMonth : debtCalendarDay(today, timing.payday, 1);
  const beforePayday = fundingAmounts();
  const paydays = new Map<string, DebtPayday>();
  let undated = zero;
  let fundRemaining = fund;
  let futureTopUp = zero;
  let regularTopUp = zero;

  const dueDates = debts.flatMap((debt) => {
    if (!debt.due_on) undated += BigInt(debt.remaining_amount);
    return getDebtInstallments(debt).filter(({ remaining }) => remaining > zero);
  }).sort((a, b) => a.dueOn.localeCompare(b.dueOn));

  for (const period of dueDates) {
    const dueOn = period.dueOn < today ? today : period.dueOn;
    const fromFund = fundRemaining < period.remaining ? fundRemaining : period.remaining;
    const topUp = period.remaining - fromFund;
    fundRemaining -= fromFund;

    let row: FundingAmounts = beforePayday;
    if (dueOn >= nextPayday) {
      const salaryInDueMonth = debtCalendarDay(dueOn, timing.payday);
      const payday = salaryInDueMonth <= dueOn ? salaryInDueMonth : debtCalendarDay(dueOn, timing.payday, -1);
      const paydayRow = paydays.get(payday) ?? { ...fundingAmounts(), payday, dueOnPayday: zero };
      if (period.dueOn === payday) paydayRow.dueOnPayday += topUp;
      paydays.set(payday, paydayRow);
      row = paydayRow;

      // Earlier gaps are paid before this plan starts. Each later deadline must be funded by paydays up to that day.
      futureTopUp += topUp;
      const paydaysAvailable = BigInt(monthNumber(payday) - monthNumber(nextPayday) + 1);
      const perPayday = (futureTopUp + paydaysAvailable - BigInt(1)) / paydaysAvailable;
      if (perPayday > regularTopUp) regularTopUp = perPayday;
    }

    row.due += period.remaining;
    row.fromFund += fromFund;
    row.topUp += topUp;
    if (topUp > zero) row.firstTopUpOn ??= dueOn;
  }

  return { nextPayday, beforePayday, paydays: [...paydays.values()], undated, regularTopUp, window: getCardPaymentWindow(today, timing) };
}
