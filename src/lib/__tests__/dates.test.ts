import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { daysUntilOccurrence, formatDaysLabel } from '../dates.ts';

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
