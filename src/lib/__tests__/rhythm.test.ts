import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeWeeklyMomentum } from '../rhythm.ts';
import type { RhythmHabit, RhythmLog } from '../../types/database.ts';

const habit: RhythmHabit = {
  id: 'h1',
  user_id: 'u1',
  title: 'Đọc sách',
  weekly_target: 4,
  color: 'blue',
  is_active: true,
  sort_order: 0,
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
};

function log(date: string, status: 'DONE' | 'REST'): RhythmLog {
  return { id: date + status, user_id: 'u1', habit_id: 'h1', log_date: date, status, note: null, created_at: date };
}

// Wednesday 16 Dec 2026; week starts Monday 14 Dec.
const TODAY = new Date(2026, 11, 16);

describe('computeWeeklyMomentum', () => {
  it('returns zeros with no active habits', () => {
    const m = computeWeeklyMomentum({ habits: [], logs: [], today: TODAY });
    assert.equal(m.weeklyPercent, 0);
    assert.equal(m.weeklyTargetTotal, 0);
  });

  it('computes the weekly percent from DONE logs', () => {
    const m = computeWeeklyMomentum({
      habits: [habit],
      logs: [log('2026-12-14', 'DONE'), log('2026-12-15', 'DONE')],
      today: TODAY,
    });
    assert.equal(m.weeklyDone, 2);
    assert.equal(m.weeklyPercent, 50);
  });

  it('lowers the target for rest days instead of counting them as misses', () => {
    const m = computeWeeklyMomentum({
      habits: [habit],
      logs: [log('2026-12-14', 'DONE'), log('2026-12-15', 'REST')],
      today: TODAY,
    });
    assert.equal(m.weeklyTargetTotal, 3);
    assert.equal(m.weeklyPercent, 33);
  });

  it('ignores logs from before this week', () => {
    const m = computeWeeklyMomentum({
      habits: [habit],
      logs: [log('2026-12-10', 'DONE')],
      today: TODAY,
    });
    assert.equal(m.weeklyDone, 0);
  });
});
