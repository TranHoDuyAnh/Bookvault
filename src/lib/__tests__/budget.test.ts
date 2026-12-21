import assert from 'node:assert/strict';
import { test } from 'node:test';
import { budgetMonth, budgetPeriod, budgetWeeks, summarizeBudgetFunds } from '../budget.ts';

test('uses the fifth through the fourth, including year boundaries', () => {
  assert.equal(budgetMonth('2027-01-04'), '2026-12');
  assert.equal(budgetMonth('2027-01-05'), '2027-01');
  assert.deepEqual(budgetPeriod('2027-01'), { start: '2027-01-05', end: '2027-02-04' });
});

test('sets aside five shares and clips the fifth week to the days left in each period', () => {
  const january = budgetWeeks('2027-01', 4_400_000, ['120000']);
  assert.equal(january[0].spent, BigInt(120000));
  assert.equal(january[0].limit, 880000);
  assert.deepEqual(january[4], { number: 5, start: '2027-02-02', end: '2027-02-04', limit: 880000, spent: BigInt(0) });
  const february = budgetWeeks('2027-02', 4_400_001, []);
  assert.equal(february[4].start, null);
  assert.equal(february.reduce((sum, week) => sum + week.limit, 0), 4_400_001);
});

test('keeps negative balances visible and reallocates closed-cycle savings within the plan', () => {
  const funds = summarizeBudgetFunds({
    plan: {
      expected_salary: 7400000, actual_salary: null, debt_amount: 2258154, living_amount: 4400000,
      reserve_amount: 500000, savings_amount: 241846, checked: [], savings_transfer: 880000,
    },
    spent: { LIVING: '3620000' }, living_weeks: [],
  });
  assert.deepEqual(funds.map(({ remaining }) => remaining), [
    BigInt(2258154), BigInt(-100000), BigInt(500000), BigInt(1121846),
  ]);
  assert.equal(funds.reduce((sum, fund) => sum + fund.adjusted, BigInt(0)), BigInt(7400000));
});
