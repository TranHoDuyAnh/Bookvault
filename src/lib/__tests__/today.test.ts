import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { groupMaintenanceForToday } from '../today.ts';
import type { MaintenanceItem } from '../../types/database.ts';

function item(id: string, next_due_at: string, extra: Partial<MaintenanceItem> = {}): MaintenanceItem {
  return {
    id,
    user_id: 'u1',
    title: id,
    category: 'OTHER',
    recurrence_mode: 'AFTER_COMPLETION',
    interval_value: 7,
    interval_unit: 'DAY',
    remind_before_days: 5,
    last_done_at: null,
    next_due_at,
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
    ...extra,
  };
}

const TODAY = new Date(2026, 11, 16);

describe('groupMaintenanceForToday', () => {
  it('splits into overdue, today and the next 7 days', () => {
    const groups = groupMaintenanceForToday(
      [
        item('late-5', '2026-12-11'),
        item('late-1', '2026-12-15'),
        item('now', '2026-12-16'),
        item('soon', '2026-12-19'),
        item('later', '2027-03-01'),
      ],
      TODAY
    );
    assert.deepEqual(groups.overdue.map((e) => e.item.id), ['late-5', 'late-1']);
    assert.deepEqual(groups.today.map((e) => e.item.id), ['now']);
    assert.deepEqual(groups.soon.map((e) => e.item.id), ['soon']);
  });

  it('ignores snoozed and paused items', () => {
    const groups = groupMaintenanceForToday(
      [
        item('snoozed', '2026-12-10', { snoozed_until: '2026-12-25' }),
        item('paused', '2026-12-10', { is_active: false }),
      ],
      TODAY
    );
    assert.equal(groups.overdue.length + groups.today.length + groups.soon.length, 0);
  });

  it('respects the soon window', () => {
    const groups = groupMaintenanceForToday([item('x', '2026-12-21')], TODAY, 3);
    assert.equal(groups.soon.length, 0);
  });
});
