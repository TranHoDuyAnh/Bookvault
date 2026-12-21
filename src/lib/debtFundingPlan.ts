import { addMonths, format, getDaysInMonth, parseISO, setDate, startOfMonth } from 'date-fns';
import { getDebtInstallments } from './debtInstallments.ts';

type ScheduledDebt = Parameters<typeof getDebtInstallments>[0];

export interface DebtTiming {
  statement_day: number;
  card_due_day: number;
  payday: number;
}

export const DEFAULT_DEBT_TIMING: DebtTiming = { statement_day: 20, card_due_day: 5, payday: 5 };

const zero = BigInt(0);
const one = BigInt(1);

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

function divideRoundUp(amount: bigint, divisor: bigint) {
  return (amount + divisor - one) / divisor;
}

export function getDebtFundingPlan(debts: ScheduledDebt[], fund: bigint, today: string, timing = DEFAULT_DEBT_TIMING) {
  const salaryThisMonth = debtCalendarDay(today, timing.payday);
  const nextPayday = salaryThisMonth >= today ? salaryThisMonth : debtCalendarDay(today, timing.payday, 1);
  let beforePaydayGapOn: string | null = null;
  let sameDayFunding = false;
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

    if (dueOn < nextPayday) {
      if (topUp > zero) beforePaydayGapOn ??= dueOn;
      continue;
    }

    const salaryInDueMonth = debtCalendarDay(dueOn, timing.payday);
    const payday = salaryInDueMonth <= dueOn ? salaryInDueMonth : debtCalendarDay(dueOn, timing.payday, -1);
    if (period.dueOn === payday && topUp > zero) sameDayFunding = true;

    // Only paydays available by this deadline can contribute to its balance.
    futureTopUp += topUp;
    const paydaysAvailable = BigInt(monthNumber(payday) - monthNumber(nextPayday) + 1);
    const perPayday = divideRoundUp(futureTopUp, paydaysAvailable);
    if (perPayday > regularTopUp) regularTopUp = perPayday;
  }

  const hasSchedule = dueDates.length > 0;
  let payoffOn: string | null = null;
  if (hasSchedule && !beforePaydayGapOn && undated === zero) {
    // Scheduled payments reduce the fund and the remaining debt by the same amount.
    // The gap closes when the sum of future contributions covers it in full.
    payoffOn = futureTopUp === zero
      ? today
      : debtCalendarDay(nextPayday, timing.payday, Number(divideRoundUp(futureTopUp, regularTopUp) - one));
  }

  return {
    nextPayday, hasSchedule, beforePaydayGapOn, sameDayFunding,
    undated, regularTopUp, payoffOn, window: getCardPaymentWindow(today, timing),
  };
}
