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
  assert.equal(plan.beforePaydayGapOn, '2027-01-04');
  assert.equal(plan.sameDayFunding, true);
  assert.equal(plan.regularTopUp, BigInt(1800000));
});

test('counts salary on the current day and carries remaining fund from one installment to the next', () => {
  const plan = getDebtFundingPlan([{ due_on: '2027-01-05', installment_count: 3, paid_amount: '0', remaining_amount: '6000000' }],
    BigInt(3000000), '2027-01-05');

  assert.equal(plan.nextPayday, '2027-01-05');
  assert.equal(plan.beforePaydayGapOn, null);
  assert.equal(plan.hasSchedule, true);
  assert.equal(plan.regularTopUp, BigInt(1000000));
});

test('clamps short payroll months, treats overdue as due now, and keeps undated debts visible', () => {
  const plan = getDebtFundingPlan([
    { due_on: '2027-02-01', remaining_amount: '2000', paid_amount: '500' },
    { due_on: '2027-03-01', remaining_amount: '1001', paid_amount: '0' },
    { due_on: null, remaining_amount: '700', paid_amount: '0' },
  ], BigInt(1000), '2027-02-22', { ...DEFAULT_DEBT_TIMING, payday: 31 });

  assert.equal(plan.nextPayday, '2027-02-28');
  assert.equal(plan.beforePaydayGapOn, '2027-02-22');
  assert.equal(plan.sameDayFunding, false);
  assert.equal(plan.regularTopUp, BigInt(1001));
  assert.equal(plan.undated, BigInt(700));
});

test('counts an earlier salary with no scheduled payments when calculating a steady amount', () => {
  const plan = getDebtFundingPlan([{ due_on: '2027-02-05', remaining_amount: '1001', paid_amount: '0' }],
    BigInt(0), '2026-12-21');
  assert.equal(plan.regularTopUp, BigInt(501));
});

test('reports an early deadline even when the next salary needs no contribution', () => {
  const plan = getDebtFundingPlan([{ due_on: '2027-01-02', remaining_amount: '1000', paid_amount: '0' }],
    BigInt(0), '2026-12-21');
  assert.equal(plan.regularTopUp, BigInt(0));
  assert.equal(plan.beforePaydayGapOn, '2027-01-02');
});

test('estimates the payday that makes the fund sufficient for all remaining debt', () => {
  const plan = getDebtFundingPlan([
    { due_on: '2027-01-05', paid_amount: '0', remaining_amount: '2000' },
    { due_on: '2027-06-05', paid_amount: '0', remaining_amount: '1500' },
  ], BigInt(1000), '2026-12-21');

  assert.equal(plan.regularTopUp, BigInt(1000));
  assert.equal(plan.payoffOn, '2027-03-05');
});

test('uses today for a fully funded plan and waits for missing dates or an early shortage', () => {
  const dated = { due_on: '2027-01-05', paid_amount: '0', remaining_amount: '2000' };
  assert.equal(getDebtFundingPlan([dated], BigInt(2000), '2026-12-21').payoffOn, '2026-12-21');
  assert.equal(getDebtFundingPlan([dated, { ...dated, due_on: null }], BigInt(0), '2026-12-21').payoffOn, null);
  assert.equal(getDebtFundingPlan([dated, { ...dated, due_on: '2027-01-04' }], BigInt(0), '2026-12-21').payoffOn, null);
  assert.equal(getDebtFundingPlan([], BigInt(0), '2026-12-21').payoffOn, null);
});

test('keeps the configured payday when the first contribution falls in a short month', () => {
  const timing = { ...DEFAULT_DEBT_TIMING, payday: 31 };
  const plan = getDebtFundingPlan([{ due_on: '2027-04-01', paid_amount: '0', remaining_amount: '1001' }],
    BigInt(0), '2027-02-22', timing);

  assert.equal(plan.nextPayday, '2027-02-28');
  assert.equal(plan.regularTopUp, BigInt(501));
  assert.equal(plan.payoffOn, '2027-03-31');
});
