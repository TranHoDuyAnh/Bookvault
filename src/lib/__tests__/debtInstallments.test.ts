import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDebtInstallments } from '../debtInstallments.ts';

test('months use the first due date as the anchor across short months and leap years', () => {
  const schedule = getDebtInstallments({
    due_on: '2028-01-31', installment_count: 6, paid_amount: '0', remaining_amount: '6000000',
  });
  assert.deepEqual(schedule.map(({ dueOn }) => dueOn), [
    '2028-01-31', '2028-02-29', '2028-03-31', '2028-04-30', '2028-05-31', '2028-06-30',
  ]);
});

test('the split reconciles whole dong and payments fill earlier installments first', () => {
  const schedule = getDebtInstallments({
    due_on: '2027-01-31', installment_count: 3, paid_amount: '500', remaining_amount: '500',
  });
  assert.deepEqual(schedule.map(({ amount }) => amount), [BigInt(334), BigInt(333), BigInt(333)]);
  assert.deepEqual(schedule.map(({ remaining }) => remaining), [BigInt(0), BigInt(167), BigInt(333)]);
});

test('existing debts retain one optional due date', () => {
  const debt = { due_on: '2027-05-31', paid_amount: '1000', remaining_amount: '2000' };
  assert.deepEqual(getDebtInstallments(debt), [
    { number: 1, dueOn: '2027-05-31', amount: BigInt(3000), remaining: BigInt(2000) },
  ]);
  assert.deepEqual(getDebtInstallments({ ...debt, due_on: null }), []);
});
