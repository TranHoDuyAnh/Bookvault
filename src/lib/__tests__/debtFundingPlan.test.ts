import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDebtFundingPlan } from '../debtFundingPlan.ts';

test('allocates the existing fund once and calculates the minimum steady monthly contribution', () => {
  const plan = getDebtFundingPlan([{ due_on: '2027-01-31', installment_count: 3, paid_amount: '0', remaining_amount: '6000000' }],
    BigInt(3000000), '2027-01-05');

  assert.deepEqual(plan.months.map(({ fromFund }) => fromFund), [BigInt(2000000), BigInt(1000000), BigInt(0)]);
  assert.deepEqual(plan.months.map(({ topUp }) => topUp), [BigInt(0), BigInt(1000000), BigInt(2000000)]);
  assert.equal(plan.regularTopUp, BigInt(1000000));
});

test('includes overdue balances now and lets the earliest deadline set the steady contribution', () => {
  const plan = getDebtFundingPlan([
    { due_on: '2026-12-31', remaining_amount: '2000000', paid_amount: '500000' },
    { due_on: '2027-01-22', remaining_amount: '1000000', paid_amount: '0' },
    { due_on: '2027-04-01', remaining_amount: '1000000', paid_amount: '0' },
    { due_on: null, remaining_amount: '700000', paid_amount: '0' },
  ], BigInt(1100000), '2027-01-05');

  assert.deepEqual(plan.months[0], {
    month: '2027-01', due: BigInt(3000000), fromFund: BigInt(1100000), topUp: BigInt(1900000), firstTopUpOn: '2027-01-05',
  });
  assert.equal(plan.regularTopUp, BigInt(1900000));
  assert.equal(plan.undated, BigInt(700000));
  assert.equal(plan.months[1].firstTopUpOn, '2027-04-01');
});

test('counts months without payments for an even contribution and rounds up in whole dong', () => {
  const plan = getDebtFundingPlan([{ due_on: '2027-01-01', remaining_amount: '100', paid_amount: '0' }],
    BigInt(1), '2026-11-29');
  assert.equal(plan.regularTopUp, BigInt(33));
  assert.equal(getDebtFundingPlan([{ due_on: '2027-01-01', remaining_amount: '100', paid_amount: '0' }],
    BigInt(0), '2026-11-29').regularTopUp, BigInt(34));
});

test('uses post-payment balances, retaining any remaining fund for later installment dates', () => {
  const debt = { due_on: '2027-01-31', installment_count: 3, paid_amount: '250', remaining_amount: '50' };
  const plan = getDebtFundingPlan([debt], BigInt(70), '2027-02-07');

  assert.deepEqual(plan.months, [{
    month: '2027-03', due: BigInt(50), fromFund: BigInt(50), topUp: BigInt(0), firstTopUpOn: null,
  }]);
  assert.equal(plan.regularTopUp, BigInt(0));
});
