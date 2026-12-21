import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupMoneyPeriods, moneyChartAxisLabel, moneyChartPeriodLabel, moneyChartScale } from '../moneyCharts.ts';
import type { MoneyEntry, MoneyKind } from '../../types/money.ts';

function entry(entry_date: string, amount: number, kind: MoneyKind): MoneyEntry {
  return { id: `${entry_date}-${amount}-${kind}`, entry_date, amount, kind, category_id: 'fixture', note: null };
}

test('groups weeks Monday to Sunday and keeps partial weeks within the selected month', () => {
  const periods = groupMoneyPeriods([
    entry('2027-07-31', 1000, 'EXPENSE'),
    entry('2027-08-01', 500, 'EXPENSE'),
    entry('2027-08-02', 1000, 'INCOME'),
    entry('2027-08-08', 300, 'EXPENSE'),
    entry('2027-08-30', 1200, 'INCOME'),
    entry('2027-09-01', 8000, 'INCOME'),
  ], '2027-08-01', '2027-08-31', 'week');

  assert.deepEqual(periods.map(({ start, end }) => [start.slice(8), end.slice(8)]),
    [['01', '01'], ['02', '08'], ['09', '15'], ['16', '22'], ['23', '29'], ['30', '31']]);
  assert.equal(periods[0].expense, BigInt(500));
  assert.equal(periods[1].income, BigInt(1000));
  assert.equal(periods[1].expense, BigInt(300));
  assert.equal(periods[2].income, BigInt(0));
  assert.equal(periods[5].income, BigInt(1200));
  assert.equal(moneyChartPeriodLabel(periods[1], 'week'), '2–8/8');
});

test('keeps every day, including days without transactions, and preserves exact totals', () => {
  const day = '2028-02-29';
  const items = Array.from({ length: 10_000 }, () => entry(day, 999_999_999_999, 'INCOME'));
  items.push(entry(day, 20, 'EXPENSE'), entry(day, 80, 'EXPENSE'));
  const periods = groupMoneyPeriods(items, '2028-02-01', day, 'day');
  assert.equal(periods.length, 29);
  assert.equal(periods[27].income, BigInt(0));
  assert.equal(periods[28].income, BigInt('9999999999990000'));
  assert.equal(periods[28].expense, BigInt(100));
});

test('keeps zero on the axis for positive, negative, mixed and flat values', () => {
  for (const values of [[10, 24], [-30, -8], [-8237, 16892], [0, 0], []]) {
    const scale = moneyChartScale(values);
    assert.ok(scale.lower <= Math.min(0, ...values));
    assert.ok(scale.upper >= Math.max(0, ...values));
    assert.ok(scale.upper > scale.lower);
    assert.ok(scale.ticks.includes(0));
  }
  assert.equal(moneyChartAxisLabel(0), '0 ₫');
});
