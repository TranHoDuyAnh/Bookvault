import assert from 'node:assert/strict';
import { test } from 'node:test';
import { debtDueDate, debtInstallments, debtPrincipal, DEFAULT_FINANCIAL_PLAN, forecastDebt, optionalPlanAmount } from '../financialPlanner.ts';
import type { DebtPayment, MoneyDebt } from '../../types/financialPlanner.ts';

const debt: MoneyDebt = {
  id: 'loan', name: 'Khoản thử', opening_principal: 24_000_000,
  balance_on: '2026-12-31', first_due_on: '2027-01-31', minimum_payment: 5_000_000, planned_payment: 6_000_000,
  estimated_charge: 0,
};

const payment: DebtPayment = {
  entry_id: 'entry', debt_id: 'loan', due_on: '2027-01-31', paid_on: '2027-01-25', principal: 3_000_000, charge: 500_000,
};

test('targets the end of April and clamps short months without drifting next month', () => {
  assert.equal(DEFAULT_FINANCIAL_PLAN.target_on, '2027-04-30');
  assert.equal(debtDueDate(debt.first_due_on, 1), '2027-02-28');
  assert.equal(debtDueDate(debt.first_due_on, 2), '2027-03-31');
  const result = forecastDebt([debt], [], '2027-01-01', DEFAULT_FINANCIAL_PLAN);
  assert.equal(result.payoffOn, '2027-04-30');
  assert.equal(result.remainingAtTarget, 0);
  assert.deepEqual(result.monthlyTotals.map(({ amount }) => amount), [6e6, 6e6, 6e6, 6e6]);
});

test('partial payments reduce principal and replace the actual part of the same period in cash estimates', () => {
  const withFee = { ...debt, estimated_charge: 500_000 };
  assert.equal(debtPrincipal(withFee, [payment]), 21_000_000);
  assert.deepEqual(debtInstallments(withFee, [payment], '2027-01-28')[0],
    { dueOn: '2027-01-31', paid: 3_500_000, remainingMinimum: 1_500_000, overdue: false });
  const result = forecastDebt([withFee], [payment], '2027-01-28', { ...DEFAULT_FINANCIAL_PLAN, monthly_debt_budget: 5_500_000 });
  assert.equal(result.remainingAtTarget, 2_000_000);
  assert.equal(result.payoffOn, '2027-05-31');
  assert.deepEqual(result.monthlyTotals[0], { month: '2027-01', amount: 6_000_000 });
  assert.deepEqual(result.budgetGap, { month: '2027-01', amount: 500_000 });
});

test('does not mark a partially paid final installment as complete', () => {
  const final = { ...debt, opening_principal: 5_000_000 };
  const unpaid = debtInstallments(final, [{ ...payment, principal: 3_000_000, charge: 0 }], '2027-02-01');
  assert.equal(unpaid[0].remainingMinimum, 2_000_000);
  assert.equal(unpaid[0].overdue, true);
});

test('missing estimates suppress payoff, while a known zero charge can be entered', () => {
  const result = forecastDebt([{ ...debt, estimated_charge: null }], [], '2027-01-01', DEFAULT_FINANCIAL_PLAN);
  assert.deepEqual(result.missing, [debt.name]);
  assert.equal(result.payoffOn, null);
  assert.equal(result.remainingAtTarget, null);
  assert.equal(optionalPlanAmount('0'), 0);
  assert.equal(optionalPlanAmount(''), null);
});

test('counts overdue minimum catch-up in the current month and keeps the explicit repayment cap visible', () => {
  const result = forecastDebt([debt], [], '2027-03-01', { ...DEFAULT_FINANCIAL_PLAN, monthly_debt_budget: 6_000_000 });
  assert.deepEqual(result.budgetGap, { month: '2027-03', amount: 10_000_000 });
  assert.equal(result.payoffOn, '2027-05-31');
  assert.equal(result.remainingAtTarget, 2_000_000);
});

test('combines different debts and keeps past targets based on recorded payments', () => {
  const shortDebt = { ...debt, id: 'loan2', opening_principal: 2_000_000, first_due_on: '2027-02-15' };
  const result = forecastDebt([debt, shortDebt], [], '2027-01-01', DEFAULT_FINANCIAL_PLAN);
  assert.equal(result.payoffOn, '2027-04-30');
  assert.deepEqual(result.monthlyTotals[1], { month: '2027-02', amount: 8_000_000 });
  const past = forecastDebt([debt], [payment], '2027-06-01', { ...DEFAULT_FINANCIAL_PLAN, target_on: '2027-01-01' });
  assert.equal(past.remainingAtTarget, debt.opening_principal);
});
