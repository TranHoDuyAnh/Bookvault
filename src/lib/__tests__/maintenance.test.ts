import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeNextDueDate, evaluateMaintenanceItem } from '../maintenance.ts';
import { matchesWorkSearch, snoozeBaseDate, workSection } from '../maintenanceWorkspace.ts';
import type { MaintenanceItem } from '../../types/database.ts';

function makeItem(overrides: Partial<MaintenanceItem> = {}): MaintenanceItem {
  return {
    id: 'm1',
    user_id: 'u1',
    title: 'Cắt tóc',
    category: 'PERSONAL_CARE',
    recurrence_mode: 'AFTER_COMPLETION',
    interval_value: 30,
    interval_unit: 'DAY',
    remind_before_days: 3,
    last_done_at: null,
    next_due_at: '2026-12-20',
    snoozed_until: null,
    vehicle_name: null,
    interval_km: null,
    last_odo: null,
    current_odo: null,
    estimated_cost: null,
    provider_name: null,
    provider_contact: null,
    auto_renew: false,
    notes: null,
    is_active: true,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
    ...overrides,
  };
}

const TODAY = new Date(2026, 11, 16); // 16 Dec 2026

describe('computeNextDueDate', () => {
  it('sliding cycle counts from the completion date', () => {
    const next = computeNextDueDate({
      recurrenceMode: 'AFTER_COMPLETION',
      intervalValue: 14,
      intervalUnit: 'DAY',
      doneAt: '2026-12-16',
    });
    assert.equal(next, '2026-12-30');
  });

  it('fixed calendar keeps the original day of month', () => {
    const next = computeNextDueDate({
      recurrenceMode: 'FIXED_CALENDAR',
      intervalValue: 1,
      intervalUnit: 'MONTH',
      doneAt: '2026-12-10',
      currentDueAt: '2026-12-05',
    });
    assert.equal(next, '2027-01-05');
  });

  it('fixed calendar skips ahead when completion is far behind', () => {
    const next = computeNextDueDate({
      recurrenceMode: 'FIXED_CALENDAR',
      intervalValue: 1,
      intervalUnit: 'MONTH',
      doneAt: '2026-12-16',
      currentDueAt: '2026-08-05',
    });
    assert.equal(next, '2027-01-05');
  });

  it('uses the original day when catching up across a short month', () => {
    const next = computeNextDueDate({
      recurrenceMode: 'FIXED_CALENDAR', intervalValue: 1, intervalUnit: 'MONTH',
      doneAt: '2026-03-04', currentDueAt: '2026-01-31',
    });
    assert.equal(next, '2026-03-31');
  });
});

describe('evaluateMaintenanceItem', () => {
  it('flags past-due items as OVERDUE', () => {
    const e = evaluateMaintenanceItem(makeItem({ next_due_at: '2026-12-13' }), TODAY);
    assert.equal(e.urgency, 'OVERDUE');
    assert.equal(e.daysUntilDue, -3);
  });

  it('flags items inside the reminder window as DUE_SOON', () => {
    const e = evaluateMaintenanceItem(makeItem({ next_due_at: '2026-12-18' }), TODAY);
    assert.equal(e.urgency, 'DUE_SOON');
  });

  it('keeps far-off items UPCOMING', () => {
    const e = evaluateMaintenanceItem(makeItem({ next_due_at: '2027-02-01' }), TODAY);
    assert.equal(e.urgency, 'UPCOMING');
  });

  it('treats a future snooze as SNOOZED', () => {
    const e = evaluateMaintenanceItem(
      makeItem({ next_due_at: '2026-12-10', snoozed_until: '2026-12-20' }),
      TODAY
    );
    assert.equal(e.urgency, 'SNOOZED');
  });

  it('uses the promised reminder to return a snoozed job to Today and count later overdue days', () => {
    const item = makeItem({ next_due_at: '2026-12-01', snoozed_until: '2026-12-16' });
    const returning = evaluateMaintenanceItem(item, TODAY);
    assert.equal(returning.urgency, 'DUE_SOON');
    assert.equal(returning.effectiveDueDate, '2026-12-16');
    assert.equal(returning.daysUntilDue, 0);
    assert.equal(workSection(returning), 'attention');
    assert.equal(evaluateMaintenanceItem(item, new Date(2026, 11, 17)).daysUntilDue, -1);
  });

  it('marks inactive items PAUSED', () => {
    const e = evaluateMaintenanceItem(makeItem({ is_active: false }), TODAY);
    assert.equal(e.urgency, 'PAUSED');
  });

  it('usage-based items are overdue once the odometer passes the interval', () => {
    const e = evaluateMaintenanceItem(
      makeItem({
        recurrence_mode: 'USAGE_BASED',
        interval_km: 1500,
        last_odo: 10000,
        current_odo: 11600,
        snoozed_until: '2027-04-01',
        next_due_at: '2027-03-01',
      }),
      TODAY
    );
    assert.equal(e.isOdoDue, true);
    assert.equal(e.urgency, 'OVERDUE');
    assert.equal(e.effectiveDueDate, '2027-03-01');
  });

  it('keeps future reminders out of the due-today list and matches Vietnamese text without accents', () => {
    const entry = evaluateMaintenanceItem(makeItem({ next_due_at: '2026-12-18', provider_name: 'Tiệm Ánh Dương' }), TODAY);
    assert.equal(workSection(entry), 'upcoming');
    assert.equal(matchesWorkSearch(entry, 'cat toc anh duong'), true);
    assert.equal(snoozeBaseDate(entry.item.next_due_at, '2026-12-16'), '2026-12-18');
  });
});
