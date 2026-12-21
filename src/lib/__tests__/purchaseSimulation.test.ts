import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comparePurchasePlans, simulationDays } from '../purchaseSimulation.ts';
import type { FinancialCashSnapshot, ScheduleRule } from '../../types/financialCashflow.ts';
import type { FinancialPlanSnapshot, MoneyDebt } from '../../types/financialPlanner.ts';

const salary: ScheduleRule = {
  id: 'salary', name: 'Lương', kind: 'INCOME', category_id: 'income', amount: 3_000_000,
  cadence: 'MONTH', start_on: '2027-02-01', end_on: null,
};
const debt: MoneyDebt = {
  id: 'debt', name: 'Vay', balance_on: '2027-01-01', first_due_on: '2027-01-10',
  opening_principal: 6_000_000, planned_payment: 3_000_000, minimum_payment: 3_000_000, estimated_charge: 0,
};

function data(opening = '3000000') {
  const cash: FinancialCashSnapshot = { today: '2027-01-01', settings: null, opening_today: opening, daily: [], budgets: [], rules: [salary], events: [] };
  const plan: FinancialPlanSnapshot = { settings: { target_on: '2027-02-28', monthly_debt_budget: null }, funds: [], allocations: [], payments: [], debts: [debt] };
  return { cash, plan, laterEntries: [], days: 120 };
}

test('compares the baseline, immediate purchase and deferred purchase without changing input data', () => {
  const source = data();
  const original = structuredClone(source);
  const result = comparePurchasePlans(source, 2_000_000, '2027-02-11', false);
  assert.deepEqual(source, original);
  assert.equal(result.baseline.firstShortage, undefined);
  assert.equal(result.baseline.debt.payoffOn, '2027-02-10');
  assert.equal(result.now.firstShortage?.day, '2027-01-10');
  assert.equal(result.now.firstShortage?.balance, BigInt(-2_000_000));
  assert.equal(result.now.debt.remainingAtGoal, BigInt(2_000_000));
  assert.equal(result.now.debt.payoffOn, '2027-03-10');
  assert.equal(result.later.firstShortage?.day, '2027-02-11');
  assert.equal(result.later.debt.payoffOn, '2027-02-10');
  assert.equal(result.later.debt.remainingAtGoal, BigInt(0));
});

test('reserving purchase money from a debt budget can delay payoff even with enough cash', () => {
  const source = data('20000000');
  source.plan.settings!.monthly_debt_budget = 3_000_000;
  const ordinary = comparePurchasePlans(source, 2_000_000, '2027-03-15', false);
  const reserved = comparePurchasePlans(source, 2_000_000, '2027-03-15', true);
  assert.equal(ordinary.now.debt.payoffOn, '2027-02-10');
  assert.equal(reserved.now.firstShortage, undefined);
  assert.equal(reserved.now.debt.payoffOn, '2027-03-10');
  assert.equal(reserved.later.debt.payoffOn, '2027-02-10');
  source.plan.settings!.monthly_debt_budget = null;
  assert.equal(comparePurchasePlans(source, 2_000_000, '2027-03-15', true).now.debt.payoffOn, '2027-03-10');
});

test('considers future entries past the base 90 days and ignores already reconciled occurrences', () => {
  const source = {
    ...data('3000000'),
    laterEntries: [{ id: 'tail', amount: 18_000_000, kind: 'EXPENSE' as const, category_id: 'bill', entry_date: '2027-04-11', note: '' }],
  };
  source.cash.events = [{ rule_id: salary.id, due_on: '2027-04-01', status: 'LINKED', entry_id: 'salary-advanced', entry_date: '2027-02-12', amount: 3_000_000 }];
  const result = comparePurchasePlans(source, 1_000_000, '2027-04-12', false);
  assert.equal(result.baseline.firstShortage?.day, '2027-04-11');
  assert.equal(result.baseline.firstShortage?.balance, BigInt(-15_000_000));
  assert.equal(result.now.lowest?.balance, BigInt(-16_000_000));
});

test('blocks debt claims if opening cash or charges are unknown and bounds the projection', () => {
  const source = data();
  source.plan.debts = [{ ...debt, estimated_charge: null }];
  assert.equal(comparePurchasePlans(source, 100, '2027-02-01', false).now.debt.status, 'unknown');
  source.cash.opening_today = null;
  assert.equal(comparePurchasePlans(source, 100, '2027-02-01', false).now.openingKnown, false);
  assert.equal(simulationDays('2026-12-20', '2027-01-20', '2027-04-30'), 132);
  assert.equal(simulationDays('2026-12-20', '2027-01-20', '2099-04-30'), 365);
});
