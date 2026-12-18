import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  countSessionsThisWeek,
  estimateOneRepMax,
  fitnessDate,
  fitnessWeekDates,
  formatFitnessDate,
  formatFitnessTime,
  formatSeconds,
  formatTarget,
  groupWeightByDate,
  isoWeekday,
  isPersonalRecord,
  movingAverage,
  suggestNext,
  summarizeSets,
} from '../fitness.ts';
import { WORKOUT_PRESETS } from '../fitnessPresets.ts';
import type { BodyMetric, WorkoutItem } from '../../types/database.ts';

const squat: WorkoutItem = {
  name: 'Dumbbell Squat',
  sets: 3,
  repMin: 12,
  repMax: 15,
  seconds: null,
  weightKg: 8.5,
  restSeconds: 105,
  notes: '',
};

const set = (set_index: number, reps: number, weight_kg: number | null = 8.5) => ({
  set_index,
  reps,
  seconds: null,
  weight_kg,
});

describe('isoWeekday', () => {
  it('maps Sunday to 7 and Monday to 1', () => {
    assert.equal(isoWeekday(new Date(2026, 11, 13)), 7); // Sun
    assert.equal(isoWeekday(new Date(2026, 11, 14)), 1); // Mon
    assert.equal(isoWeekday(new Date(2026, 11, 16)), 3); // Wed
  });
});

describe('formatting', () => {
  it('formats seconds and targets', () => {
    assert.equal(formatSeconds(125), '2:05');
    assert.equal(formatTarget(squat, 'STRENGTH'), '3 × 12–15');
    assert.equal(formatTarget({ ...squat, sets: 1, repMin: 50, repMax: 50 }, 'CIRCUIT'), '50 lần');
    assert.equal(formatTarget({ ...squat, repMin: null, repMax: null, seconds: 120, sets: 1 }, 'CIRCUIT'), '2 phút');
  });
});

describe('fitness dates', () => {
  it('uses Vietnam time when the UTC date and workout date differ', () => {
    const start = new Date('2026-12-13T23:15:00Z');
    assert.equal(fitnessDate(start), '2026-12-14');
    assert.equal(formatFitnessTime(start), '06:15');
    assert.match(formatFitnessDate('2026-12-14'), /Thứ Hai.*14\/12\/2026/i);
    const week = fitnessWeekDates('2026-12-14');
    assert.equal(week[0], '2026-12-14');
    assert.equal(week[6], '2026-12-20');
    assert.deepEqual(fitnessWeekDates('2026-12-20'), week);
  });

  it('keeps morning and evening readings and gives each day equal weight in the trend', () => {
    const reading = (id: string, date: string, kg: number | null, measuredAt: string | null): BodyMetric => ({
      id, user_id: 'user', metric_date: date, weight_kg: kg, measured_at: measuredAt,
      waist_cm: null, notes: null, created_at: '2026-12-15T00:00:00Z', updated_at: '2026-12-15T00:00:00Z',
    });
    const days = groupWeightByDate([
      reading('morning', '2026-12-15', 70, '2026-12-14T23:15:00Z'),
      reading('legacy', '2026-12-14', 72, null),
      reading('evening', '2026-12-15', 71, '2026-12-15T13:30:00Z'),
      reading('waist', '2026-12-16', null, null),
    ]);
    assert.deepEqual(days.map((day) => day.entries.map((entry) => entry.id)), [['evening', 'morning'], ['legacy']]);
    assert.equal(days[1].entries[0].measured_at, null);
    assert.equal(movingAverage(days).at(-1)?.value, 71.25);
  });
});

describe('suggestNext', () => {
  it('gives the target range when there is no history', () => {
    const s = suggestNext(squat, undefined);
    assert.match(s.message, /12–15/);
    assert.equal(s.repsForSet(1), 12);
    assert.equal(s.readyToProgress, false);
  });

  it('keeps last reps as the starting point', () => {
    const s = suggestNext(squat, [set(1, 13), set(2, 12), set(3, 12)]);
    assert.equal(s.repsForSet(1), 13);
    assert.equal(s.repsForSet(2), 12);
    assert.equal(s.readyToProgress, false);
  });

  it('flags progression when every set hit the top of the range', () => {
    const s = suggestNext(squat, [set(1, 15), set(2, 15), set(3, 15)]);
    assert.equal(s.readyToProgress, true);
    assert.match(s.message, /tăng tạ/);
  });

  it('does not flag progression when sets are missing', () => {
    const s = suggestNext(squat, [set(1, 15), set(2, 15)]);
    assert.equal(s.readyToProgress, false);
  });

  it('handles timed exercises', () => {
    const plank: WorkoutItem = { ...squat, name: 'Plank', sets: 1, repMin: null, repMax: null, seconds: 120 };
    const s = suggestNext(plank, [{ set_index: 1, reps: null, seconds: 100, weight_kg: null }]);
    assert.match(s.message, /1:40/);
  });
});

describe('personal records', () => {
  const history = [set(1, 12), set(2, 13)];

  it('is never a record with no history', () => {
    assert.equal(isPersonalRecord([], set(1, 20)), false);
  });

  it('detects more reps at the same weight', () => {
    assert.equal(isPersonalRecord(history, set(1, 14)), true);
  });

  it('does not count a tie or a lower result', () => {
    assert.equal(isPersonalRecord(history, set(1, 13)), false);
    assert.equal(isPersonalRecord(history, set(1, 10)), false);
  });

  it('detects the same reps at a heavier weight', () => {
    assert.equal(isPersonalRecord(history, set(1, 13, 10)), true);
  });

  it('compares seconds for timed sets', () => {
    const h = [{ reps: null, seconds: 100, weight_kg: null }];
    assert.equal(isPersonalRecord(h, { reps: null, seconds: 110, weight_kg: null }), true);
    assert.equal(isPersonalRecord(h, { reps: null, seconds: 90, weight_kg: null }), false);
  });
});

describe('numbers', () => {
  it('estimates one-rep max', () => {
    assert.equal(estimateOneRepMax(100, 1), 100);
    assert.equal(estimateOneRepMax(60, 10), 80);
    assert.equal(estimateOneRepMax(0, 10), 0);
  });

  it('summarizes sets', () => {
    const s = summarizeSets([set(1, 10, 10), set(2, 8, 10)]);
    assert.deepEqual(s, { totalSets: 2, totalReps: 18, volumeKg: 180 });
  });

  it('computes a trailing 7-day average', () => {
    const avg = movingAverage([
      { date: '2026-12-10', value: 70 },
      { date: '2026-12-11', value: 71 },
      { date: '2026-12-12', value: 72 },
      { date: '2026-12-20', value: 69 },
    ]);
    assert.equal(avg[2].value, 71);
    // Only the last point is inside its own window after an 8-day gap.
    assert.equal(avg[3].value, 69);
  });

  it('counts sessions in the current Monday-based week', () => {
    const today = new Date(2026, 11, 16); // Wed
    const n = countSessionsThisWeek(['2026-12-13', '2026-12-14', '2026-12-16', '2026-12-17'], today);
    assert.equal(n, 2); // Mon + Wed; Sunday is last week, Thursday is in the future
  });
});

describe('presets', () => {
  it('match the calendar programme', () => {
    const morning = WORKOUT_PRESETS.find((p) => p.key === 'morning-boost');
    const legs = WORKOUT_PRESETS.find((p) => p.key === 'legs');
    assert.equal(morning?.rounds, 2);
    assert.equal(morning?.items.length, 7);
    assert.equal(morning?.items.find((i) => i.name === 'Plank')?.seconds, 120);
    assert.deepEqual(
      legs?.items.map((i) => `${i.name} ${i.sets}x${i.repMin}-${i.repMax}`),
      [
        'Dumbbell Squat 3x12-15',
        'Romanian Deadlift 3x10-12',
        'Reverse Lunge 2x8-10',
        'Calf Raise 2x15-20',
      ]
    );
  });
});
