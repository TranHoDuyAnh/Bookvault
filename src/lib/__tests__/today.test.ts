import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chooseTodayFocus, groupMaintenanceForToday, todayCalendarEntries, todayInVietnam } from '../today.ts';
import type { ImportantDate, MaintenanceItem } from '../../types/database.ts';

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

describe('daily priorities in Vietnam time', () => {
  it('classifies dates after midnight in Vietnam while UTC is still yesterday', () => {
    const { date, civil, hour } = todayInVietnam(new Date('2026-12-15T17:15:00.000Z'));
    assert.equal(date, '2026-12-16');
    assert.equal(hour, 0);
    const groups = groupMaintenanceForToday([
      item('now', date, { remind_before_days: 0 }),
      item('snoozed', '2026-12-15', { snoozed_until: '2026-12-18' }),
      item('horizon', '2026-12-19', { remind_before_days: 0 }),
    ], civil);
    assert.deepEqual(groups.today.map((entry) => entry.item.id), ['now']);
    assert.deepEqual(groups.soon.map((entry) => entry.item.id), ['snoozed', 'horizon']);
  });

  it('shows the next date of a recurring event', () => {
    const event: ImportantDate = {
      id: 'e', user_id: 'u', title: 'Sinh nhật', category: 'BIRTHDAY', event_date: '1990-01-02',
      is_recurring: true, person_name: null, notes: null, reminder_days_before: 3, created_at: '2026-01-01',
    };
    const events = todayCalendarEntries([event], new Date(2026, 11, 31));
    assert.equal(events[0].date, '2027-01-02');
    assert.equal(events[0].days, 2);
  });

  it('keeps due work visible and uses personal preferences when the day is clear', () => {
    const personal = {
      workout: { label: 'Lịch tập', title: 'Buổi tối', href: '#today-workout', action: 'Mở' },
      reading: { label: 'Đang đọc', title: 'Sách', href: '#today-reading', action: 'Mở' },
    };
    const clear = groupMaintenanceForToday([], TODAY);
    const tasks = groupMaintenanceForToday([item('Việc đến hạn', '2026-12-16')], TODAY);
    assert.equal(chooseTodayFocus({ tasks, events: [], personal, priority: 'reading' })?.title, 'Việc đến hạn');
    assert.equal(chooseTodayFocus({ tasks: clear, events: [], personal, priority: 'reading' })?.title, 'Sách');
    assert.equal(chooseTodayFocus({ tasks: clear, events: [], personal, priority: 'auto', workoutLater: true })?.title, 'Sách');
    assert.equal(chooseTodayFocus({ tasks: clear, events: [], personal, priority: 'auto' })?.title, 'Buổi tối');
  });
});
