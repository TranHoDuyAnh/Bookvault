import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateCashflow, parseOpeningCash, scheduledOccurrences } from '../financialCashflow.ts';
import { forecastDebtCash } from '../financialPlanner.ts';
import type { ScheduleRule, ScheduleEvent } from '../../types/financialCashflow.ts';
import type { MoneyDebt, DebtPayment } from '../../types/financialPlanner.ts';

const rule: ScheduleRule = {
  id: 'bill', name: 'Tiền nhà', kind: 'EXPENSE', category_id: 'home', amount: 4_000_000,
  cadence: 'MONTH', start_on: '2027-01-31', end_on: null,
};

test('keeps the original monthly or yearly anchor after a short month', () => {
  const dates = scheduledOccurrences([rule], [], '2027-04-30');
  assert.deepEqual(dates.map(({ dueOn }) => dueOn), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  assert.deepEqual(scheduledOccurrences([{ ...rule, cadence: 'YEAR', start_on: '2024-02-29' }], [], '2028-02-29').map(({ dueOn }) => dueOn),
    ['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
});

test('uses the final inclusive date and excludes linked or skipped occurrences individually', () => {
  const weekly = { ...rule, cadence: 'WEEK' as const, end_on: '2027-02-21' };
  const event: ScheduleEvent = { rule_id: rule.id, due_on: '2027-02-07', status: 'LINKED', entry_id: 'entry', entry_date: '2027-02-06', amount: 500 };
  const skipped: ScheduleEvent = { ...event, due_on: '2027-02-14', status: 'SKIPPED', entry_id: null, entry_date: null, amount: null };
  assert.deepEqual(scheduledOccurrences([weekly], [event, skipped], '2027-03-31').map(({ dueOn }) => dueOn), ['2027-01-31', '2027-02-21']);
});

test('shows the first closing-day shortage before confirmed or scheduled income arrives', () => {
  const today = '2027-01-31';
  const result = calculateCashflow({
    today, opening_today: '2000000',
    daily: [{ entry_date: '2027-02-01', income: '0', expense: '500000' }],
  }, [
    { rule, dueOn: '2027-01-30' },
    { rule: { ...rule, kind: 'INCOME', amount: 20_000_000 }, dueOn: '2027-01-30' },
    { rule: { ...rule, kind: 'INCOME', amount: 8_000_000 }, dueOn: '2027-02-03' },
  ], [{ date: '2027-02-01', amount: 1_000_000, minimumOnly: false }], 5);
  assert.equal(result.rows[0].plannedIncome, BigInt('0'));
  assert.equal(result.firstShortage?.day, today);
  assert.equal(result.firstShortage?.balance, BigInt('-2000000'));
  assert.equal(result.lowest?.balance, BigInt('-3500000'));
  assert.equal(result.closing, BigInt('4500000'));
});

test('does not subtract a linked bill twice and preserves exact ledger amounts', () => {
  const today = '2027-01-31';
  const paid: ScheduleEvent = { rule_id: rule.id, due_on: today, status: 'LINKED', entry_id: 'paid', amount: 3_900_000, entry_date: today };
  const outstanding = scheduledOccurrences([rule], [paid], today);
  const result = calculateCashflow({ today, opening_today: '9007199254740993',
    daily: [{ entry_date: today, income: '0', expense: '3900000' }] }, outstanding, [], 1);
  assert.equal(result.closing, BigInt('9007199250840993'));
  assert.equal(calculateCashflow({ today, opening_today: null, daily: [] }, [], [], 1).closing, null);
  assert.equal(parseOpeningCash('-1.000.000'), -1_000_000);
  assert.equal(parseOpeningCash('0'), 0);
  assert.equal(parseOpeningCash('x'), null);
});

test('cash forecast uses dated debt payments net of actual entries and reserves the minimum when fees are unknown', () => {
  const debt: MoneyDebt = { id: 'known', name: 'Vay', opening_principal: 6_000_000, balance_on: '2027-01-01',
    first_due_on: '2027-01-31', planned_payment: 4_000_000, minimum_payment: 3_000_000, estimated_charge: 500_000 };
  const payment: DebtPayment = { debt_id: 'known', entry_id: 'one', paid_on: '2027-01-26', due_on: '2027-01-31', principal: 1_000_000, charge: 500_000 };
  const result = forecastDebtCash([debt, { ...debt, id: 'unknown', name: 'Ước tính', estimated_charge: null }], [payment], '2027-01-27', '2027-02-28');
  assert.deepEqual(result, [
    { date: '2027-01-31', amount: 2_500_000, name: 'Vay', minimumOnly: false },
    { date: '2027-02-28', amount: 3_000_000, name: 'Vay', minimumOnly: false },
    { date: '2027-01-31', amount: 3_000_000, name: 'Ước tính', minimumOnly: true },
    { date: '2027-02-28', amount: 3_000_000, name: 'Ước tính', minimumOnly: true },
  ]);
});
