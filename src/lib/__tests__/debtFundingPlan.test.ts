import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_DEBT_TIMING, getCardPaymentWindow, getDebtFundingPlan } from '../debtFundingPlan.ts';

test('uses the active statement window across December and lets day 5 finish that cycle', () => {
  const window = { opensOn: '2026-12-20', closesOn: '2027-01-05' };
  assert.deepEqual(getCardPaymentWindow('2026-12-21', DEFAULT_DEBT_TIMING), window);
  assert.deepEqual(getCardPaymentWindow('2027-01-05', DEFAULT_DEBT_TIMING), window);
  assert.deepEqual(getCardPaymentWindow('2027-01-06', DEFAULT_DEBT_TIMING),
    { opensOn: '2027-01-20', closesOn: '2027-02-05' });
});

test('reserves the fund for pre-payday deadlines and puts the due-on-payday amount on that salary', () => {
  const plan = getDebtFundingPlan([
    { due_on: '2027-01-04', paid_amount: '0', remaining_amount: '2000000' },
    { due_on: '2027-01-05', paid_amount: '0', remaining_amount: '1000000' },
    { due_on: '2027-02-04', paid_amount: '0', remaining_amount: '800000' },
    { due_on: '2027-02-05', paid_amount: '0', remaining_amount: '500000' },
  ], BigInt(1500000), '2026-12-21');

  assert.equal(plan.nextPayday, '2027-01-05');
  assert.deepEqual(plan.beforePayday, {
    due: BigInt(2000000), fromFund: BigInt(1500000), topUp: BigInt(500000), firstTopUpOn: '2027-01-04',
  });
  assert.deepEqual(plan.paydays.map(({ payday, topUp, dueOnPayday }) => ({ payday, topUp, dueOnPayday })), [
    { payday: '2027-01-05', topUp: BigInt(1800000), dueOnPayday: BigInt(1000000) },
    { payday: '2027-02-05', topUp: BigInt(500000), dueOnPayday: BigInt(500000) },
  ]);
  assert.equal(plan.regularTopUp, BigInt(1800000));
});

test('counts salary on the current day and carries remaining fund from one installment to the next', () => {
  const plan = getDebtFundingPlan([{ due_on: '2027-01-05', installment_count: 3, paid_amount: '0', remaining_amount: '6000000' }],
    BigInt(3000000), '2027-01-05');

  assert.equal(plan.nextPayday, '2027-01-05');
  assert.equal(plan.beforePayday.due, BigInt(0));
  assert.deepEqual(plan.paydays.map(({ topUp }) => topUp), [BigInt(0), BigInt(1000000), BigInt(2000000)]);
  assert.equal(plan.regularTopUp, BigInt(1000000));
});

test('clamps short payroll months, treats overdue as due now, and keeps undated debts visible', () => {
  const plan = getDebtFundingPlan([
    { due_on: '2027-02-01', remaining_amount: '2000', paid_amount: '500' },
    { due_on: '2027-03-01', remaining_amount: '1001', paid_amount: '0' },
    { due_on: null, remaining_amount: '700', paid_amount: '0' },
  ], BigInt(1000), '2027-02-22', { ...DEFAULT_DEBT_TIMING, payday: 31 });

  assert.equal(plan.nextPayday, '2027-02-28');
  assert.equal(plan.beforePayday.firstTopUpOn, '2027-02-22');
  assert.equal(plan.beforePayday.topUp, BigInt(1000));
  assert.equal(plan.paydays[0].payday, '2027-02-28');
  assert.equal(plan.regularTopUp, BigInt(1001));
  assert.equal(plan.undated, BigInt(700));
});

test('counts an earlier salary with no scheduled payments when calculating a steady amount', () => {
  const plan = getDebtFundingPlan([{ due_on: '2027-02-05', remaining_amount: '1001', paid_amount: '0' }],
    BigInt(0), '2026-12-21');
  assert.equal(plan.regularTopUp, BigInt(501));
});
