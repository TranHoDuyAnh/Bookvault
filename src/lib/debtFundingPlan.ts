import { getDebtInstallments } from './debtInstallments.ts';

type ScheduledDebt = Parameters<typeof getDebtInstallments>[0];

export interface DebtFundingMonth {
  month: string;
  due: bigint;
  fromFund: bigint;
  topUp: bigint;
  firstTopUpOn: string | null;
}

function monthNumber(date: string) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
}

export function getDebtFundingPlan(debts: ScheduledDebt[], fund: bigint, today: string) {
  const zero = BigInt(0);
  const months = new Map<string, DebtFundingMonth>();
  let undated = zero;
  let fundRemaining = fund;
  let totalDue = zero;
  let regularTopUp = zero;

  const dueDates = debts.flatMap((debt) => {
    if (!debt.due_on) undated += BigInt(debt.remaining_amount);
    return getDebtInstallments(debt).filter(({ remaining }) => remaining > zero);
  }).sort((a, b) => a.dueOn.localeCompare(b.dueOn));

  for (const period of dueDates) {
    const dueOn = period.dueOn < today ? today : period.dueOn;
    const month = dueOn.slice(0, 7);
    const row = months.get(month) ?? { month, due: zero, fromFund: zero, topUp: zero, firstTopUpOn: null };
    const fromFund = fundRemaining < period.remaining ? fundRemaining : period.remaining;
    const topUp = period.remaining - fromFund;
    fundRemaining -= fromFund;
    totalDue += period.remaining;

    row.due += period.remaining;
    row.fromFund += fromFund;
    row.topUp += topUp;
    if (topUp > zero) row.firstTopUpOn ??= dueOn;
    months.set(month, row);

    // A steady contribution has to cover every deadline, not just the final total.
    const monthsAvailable = BigInt(monthNumber(dueOn) - monthNumber(today) + 1);
    if (totalDue > fund) {
      const needed = (totalDue - fund + monthsAvailable - BigInt(1)) / monthsAvailable;
      if (needed > regularTopUp) regularTopUp = needed;
    }
  }

  return { months: [...months.values()], undated, regularTopUp };
}
