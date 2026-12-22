import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { between, readingDays, weekRange } from '../week.ts';

describe('weekly review dates', () => {
  it('runs Monday to Sunday and compares the running week with the same days before', () => {
    assert.deepEqual(weekRange('2026-12-22'), {
      from: '2026-12-21', to: '2026-12-27', end: '2026-12-22', previousFrom: '2026-12-14', previousEnd: '2026-12-15',
    });
  });

  it('keeps Sunday in its own week and covers a full past week across the new year', () => {
    assert.equal(weekRange('2027-01-03').from, '2026-12-28');
    assert.deepEqual(weekRange('2027-01-04', 1), {
      from: '2026-12-28', to: '2027-01-03', end: '2027-01-03', previousFrom: '2026-12-21', previousEnd: '2026-12-27',
    });
  });

  it('includes both edges and ignores the time of day or a missing date', () => {
    assert.equal(between('2026-12-21', '2026-12-21', '2026-12-27'), true);
    assert.equal(between('2026-12-27T23:00:00', '2026-12-21', '2026-12-27'), true);
    assert.equal(between('2026-12-28', '2026-12-21', '2026-12-27'), false);
    assert.equal(between(null, '2026-12-21', '2026-12-27'), false);
  });

  it('counts each ticked reading day once and tells apart a missing habit from no reading', () => {
    const habits = [{ id: 'a', title: 'Đọc sách 20 phút' }, { id: 'b', title: 'đọc truyện' }, { id: 'c', title: 'Dọn độc thân' }];
    const log = (habit_id: string, log_date: string, status = 'DONE') => ({ habit_id, log_date, status });
    const logs = [log('a', '2026-12-21'), log('b', '2026-12-21'), log('a', '2026-12-22', 'REST'), log('c', '2026-12-23'), log('a', '2026-12-28')];
    assert.equal(readingDays(habits, logs, '2026-12-21', '2026-12-27'), 1);
    assert.equal(readingDays(habits, [], '2026-12-21', '2026-12-27'), 0);
    assert.equal(readingDays([habits[2]], logs, '2026-12-21', '2026-12-27'), null);
  });
});
