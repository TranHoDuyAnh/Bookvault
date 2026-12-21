import assert from 'node:assert/strict';
import { test } from 'node:test';
import { budgetMonth, budgetPeriod, budgetWeekCycles, budgetWeekDates, budgetWeekStart, summarizeBudgetFunds, visibleBudgetWeek } from '../budget.ts';

test('uses the fifth through the fourth, including year boundaries', () => {
  assert.equal(budgetMonth('2027-01-04'), '2026-12');
  assert.equal(budgetMonth('2027-01-05'), '2027-01');
  assert.deepEqual(budgetPeriod('2027-01'), { start: '2027-01-05', end: '2027-02-04' });
});

test('a Monday to Sunday week can include two salary periods around the fifth', () => {
  assert.equal(budgetWeekStart('2027-02-05'), '2027-02-01');
  assert.deepEqual(budgetWeekDates('2027-02-01'), { start: '2027-02-01', end: '2027-02-07' });
  assert.deepEqual(budgetWeekCycles('2027-02-01', '2027-02-07'), ['2027-01-05', '2027-02-05']);
  assert.deepEqual(budgetWeekDates('2027-02-01', -1), { start: '2027-01-25', end: '2027-01-31' });
});

test('week navigation skips consecutive hidden weeks in both directions and includes restored weeks', () => {
  const hidden = new Set(['2026-12-28', '2027-01-04']);
  assert.equal(visibleBudgetWeek('2026-12-28', hidden, 1), '2027-01-11');
  assert.equal(visibleBudgetWeek('2027-01-04', hidden, -1), '2026-12-21');
  hidden.delete('2026-12-28');
  assert.equal(visibleBudgetWeek('2027-01-04', hidden, -1), '2026-12-28');
  assert.equal(visibleBudgetWeek('1900-01-01', new Set(['1900-01-01']), -1), null);
  assert.equal(visibleBudgetWeek('9999-12-27', new Set(['9999-12-27']), 1), null);
});

test('uses custom funds from the catalog and moves closed-cycle surplus within the plan', () => {
  const funds = summarizeBudgetFunds({
    plan: {
      expected_salary: 7400000, actual_salary: null,
      allocations: { DEBT: 2258154, LIVING: 4400000, RESERVE: 500000, SAVINGS: 191846, custom: 50000 },
      checked: [], savings_transfer: 880000,
    },
    spent: { LIVING: '3620000', custom: '31000' },
  }, [
    { id: 'DEBT', name: 'Trả nợ' }, { id: 'LIVING', name: 'Sinh hoạt' }, { id: 'RESERVE', name: 'Dự phòng' },
    { id: 'SAVINGS', name: 'Tiết kiệm' }, { id: 'custom', name: 'Du lịch' },
  ]);

  assert.deepEqual(funds.map(({ remaining }) => remaining), [
    BigInt(2258154), BigInt(-100000), BigInt(500000), BigInt(1071846), BigInt(19000),
  ]);
  assert.equal(funds.reduce((sum, fund) => sum + fund.adjusted, BigInt(0)), BigInt(7400000));
});
