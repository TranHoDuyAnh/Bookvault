import { addMonths, format, parseISO } from 'date-fns';
import type { PersonalDebt } from '../services/personalDebt.ts';

export const MAX_DEBT_INSTALLMENTS = 60;

export function debtInstallmentDate(firstDue: string, index: number): string {
  return format(addMonths(parseISO(firstDue), index), 'yyyy-MM-dd');
}

export function getDebtInstallments(debt: Pick<PersonalDebt, 'due_on' | 'installment_count' | 'paid_amount' | 'remaining_amount'>) {
  const firstDue = debt.due_on;
  if (!firstDue) return [];

  const count = debt.installment_count ?? 1;
  const paid = BigInt(debt.paid_amount);
  const total = paid + BigInt(debt.remaining_amount);
  const baseAmount = total / BigInt(count);
  const extra = total % BigInt(count);
  const zero = BigInt(0);
  let paidLeft = paid;

  return Array.from({ length: count }, (_, index) => {
    const amount = baseAmount + (BigInt(index) < extra ? BigInt(1) : zero);
    const paidHere = paidLeft < amount ? paidLeft : amount;
    paidLeft -= paidHere;

    return {
      number: index + 1,
      dueOn: debtInstallmentDate(firstDue, index),
      amount,
      remaining: amount - paidHere,
    };
  });
}
