import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseISO } from 'date-fns';
import { buildMonthCalendar, daysUntilOccurrence, formatDaysLabel, getDateOccurrence, importantDateReminders } from '../dates.ts';
import { vietnamDateKey, vietnamLunarDate, vietnamSolarDate } from '../vietnamCalendar.ts';
import type { ImportantDate } from '../../types/database.ts';

const TODAY = new Date(2026, 11, 16);

describe('daysUntilOccurrence', () => {
  it('counts to the next anniversary for recurring events', () => {
    assert.equal(daysUntilOccurrence('1990-12-20', true, TODAY), 4);
  });

  it('rolls over to next year once this year has passed', () => {
    assert.equal(daysUntilOccurrence('1990-12-10', true, TODAY), 359);
  });

  it('returns 0 on the day itself', () => {
    assert.equal(daysUntilOccurrence('2000-12-16', true, TODAY), 0);
  });

  it('is negative for past one-off events', () => {
    assert.equal(daysUntilOccurrence('2026-12-10', false, TODAY), -6);
  });

  it('returns null for invalid input', () => {
    assert.equal(daysUntilOccurrence('not-a-date', true, TODAY), null);
  });
});

describe('formatDaysLabel', () => {
  it('formats common cases in Vietnamese', () => {
    assert.equal(formatDaysLabel(0), 'Hôm nay');
    assert.equal(formatDaysLabel(1), 'Ngày mai');
    assert.equal(formatDaysLabel(5), 'Còn 5 ngày');
  });
});

const birthday: ImportantDate = {
  id: 'birthday', user_id: 'user', title: 'Sinh nhật mẹ', category: 'BIRTHDAY',
  event_date: '2025-01-29', is_recurring: true, person_name: null, notes: null,
  reminder_days_before: 3, created_at: '2025-01-01T00:00:00Z',
};

describe('Vietnamese lunar calendar', () => {
  it('uses Vietnam’s civil day and the Vietnamese date of Tết in 2007', () => {
    assert.equal(vietnamDateKey(new Date('2026-02-16T17:00:00Z')), '2026-02-17');
    const newYear = { day: 1, month: 1, year: 2007, leap: false };
    assert.deepEqual(vietnamLunarDate('2007-02-17'), newYear);
    assert.equal(vietnamSolarDate(newYear), '2007-02-17');
  });

  it('rolls lunar anniversaries and reminder dates forward together', () => {
    const lunar = { ...birthday, calendar_system: 'LUNAR' } as const;
    assert.deepEqual(getDateOccurrence(lunar, parseISO('2026-02-14')), {
      date: '2026-02-17', days: 3, years: 1, reminderDate: '2026-02-14',
    });
    assert.equal(getDateOccurrence(lunar, parseISO('2026-02-18'))?.date, '2027-02-06');
    assert.equal(getDateOccurrence(birthday, parseISO('2026-01-14'))?.date, '2026-01-29');
  });

  it('falls back to the regular month and last day where needed', () => {
    const leapAnchor = { ...birthday, calendar_system: 'LUNAR', event_date: '2025-07-25' } as const;
    assert.equal(vietnamLunarDate(leapAnchor.event_date)?.leap, true);
    assert.equal(getDateOccurrence(leapAnchor, parseISO('2026-01-01'))?.date, '2026-07-14');
    const lastDay = { ...leapAnchor, event_date: '2026-05-16' };
    assert.equal(vietnamLunarDate(lastDay.event_date)?.day, 30);
    assert.equal(getDateOccurrence(lastDay, parseISO('2027-01-01'))?.date, '2027-05-05');
    assert.equal(vietnamSolarDate({ day: 30, month: 3, year: 2027, leap: false }), null);
  });
});

describe('important date reminders', () => {
  it('keeps zero and disabled distinct, and sends the digest only on the two scheduled days', () => {
    const entries = [
      { ...birthday, id: 'advance', event_date: '2026-01-02' },
      { ...birthday, id: 'same-day', event_date: '2026-01-02', reminder_days_before: 0 },
      { ...birthday, id: 'off', event_date: '2026-01-02', reminder_enabled: false },
    ];
    const ids = (date: string, delivery: 'bell' | 'push') => importantDateReminders(entries, parseISO(date), delivery).map(({ entry }) => entry.id);
    assert.deepEqual(ids('2025-12-30', 'push'), ['advance']);
    assert.deepEqual(ids('2026-01-01', 'push'), []);
    assert.deepEqual(ids('2026-01-01', 'bell'), ['advance']);
    assert.deepEqual(ids('2026-01-02', 'push'), ['advance', 'same-day']);
  });

  it('uses February 28 in a non-leap year and keeps non-recurring dates in the past', () => {
    const leapBirthday = { ...birthday, event_date: '2000-02-29' };
    assert.equal(getDateOccurrence(leapBirthday, parseISO('2027-01-01'))?.date, '2027-02-28');
    const past = { ...leapBirthday, is_recurring: false };
    assert.deepEqual(importantDateReminders([past], parseISO('2027-01-01'), 'bell'), []);
  });

  it('lays out full Monday-first weeks across month boundaries', () => {
    const month = buildMonthCalendar('2026-02-17');
    assert.equal(month.first, '2026-02-01');
    assert.equal(month.last, '2026-02-28');
    assert.equal(month.cells[0], '2026-01-26');
    assert.equal(month.cells.at(-1), '2026-03-01');
  });
});
