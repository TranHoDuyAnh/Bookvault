import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildGithubHeatmapGrid, computeWeeklyMomentum, rhythmToday, rhythmWeekDates, summarizeRhythmWeek } from '../rhythm.ts';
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

describe('rhythm calendar', () => {
  it('uses Vietnam time and keeps Monday through Sunday across a year boundary', () => {
    assert.equal(rhythmToday(new Date('2026-12-31T17:30:00Z')), '2027-01-01');
    assert.deepEqual(rhythmWeekDates('2027-01-01'), [
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
      '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
  });

  it('counts rest in the selected week and leaves future entries out', () => {
    const history = [log('2026-12-07', 'DONE'), log('2026-12-09', 'REST'), log('2026-12-17', 'DONE')];
    const [past] = summarizeRhythmWeek([habit], history, '2026-12-10', '2026-12-16');
    assert.deepEqual({ done: past.done, rest: past.rest, target: past.target }, { done: 1, rest: 1, target: 3 });
    assert.equal(summarizeRhythmWeek([habit], history, '2026-12-16', '2026-12-16')[0].done, 0);
  });

  it('retains history when a habit is paused and filters that habit independently', () => {
    const paused = { ...habit, is_active: false };
    const other = { ...habit, id: 'h2' };
    const logs = [log('2026-12-14', 'DONE'), { ...log('2026-12-14', 'DONE'), habit_id: 'h2' }, log('2026-12-17', 'DONE')];
    const all = buildGithubHeatmapGrid({ habits: [paused, other], logs, today: TODAY, weeksCount: 1 });
    const filtered = buildGithubHeatmapGrid({ habits: [paused, other], logs, selectedHabitId: paused.id, today: TODAY, weeksCount: 1 });
    assert.equal(all.totalDoneInRange, 2);
    assert.equal(filtered.totalDoneInRange, 1);
    assert.equal(filtered.columns[0].days[0].level, 1);
  });
});
