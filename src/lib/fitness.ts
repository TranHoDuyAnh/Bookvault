import type { BodyMetric, WorkoutItem, WorkoutSet } from '../types/database.ts';

const FITNESS_TIME_ZONE = 'Asia/Ho_Chi_Minh';
const fitnessDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: FITNESS_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});
const fitnessTimeFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: FITNESS_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const fitnessDayLabel = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'UTC', weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function fitnessDate(date: Date): string {
  return fitnessDateFormat.format(date);
}

export function formatFitnessDate(date: string): string {
  return fitnessDayLabel.format(new Date(date));
}

export function formatFitnessTime(date: Date): string {
  return fitnessTimeFormat.format(date);
}

export function shiftFitnessDate(date: string, days: number): string {
  const shifted = new Date(date);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/** Seven date keys in the Monday-based week containing the given date. */
export function fitnessWeekDates(date: string): string[] {
  const daysSinceMonday = (new Date(date).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => shiftFitnessDate(date, i - daysSinceMonday));
}

export type SetLike = Pick<WorkoutSet, 'set_index' | 'reps' | 'seconds' | 'weight_kg'>;

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(date: Date): number {
  const day = date.getDay();
  return day === 0 ? 7 : day;
}

export const WEEKDAY_LABELS: Record<number, string> = {
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  7: 'CN',
};

export function isTimed(item: Pick<WorkoutItem, 'seconds'>): boolean {
  return item.seconds !== null && item.seconds > 0;
}

export function formatSeconds(total: number): string {
  const s = Math.max(0, Math.round(total));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

/** "3 × 12–15", "50 lần", "2 phút" */
export function formatTarget(item: WorkoutItem, kind: 'STRENGTH' | 'CIRCUIT'): string {
  if (isTimed(item)) {
    const secs = item.seconds as number;
    const time = secs >= 60 && secs % 60 === 0 ? `${secs / 60} phút` : `${secs} giây`;
    return kind === 'STRENGTH' && item.sets > 1 ? `${item.sets} × ${time}` : time;
  }
  const { repMin, repMax } = item;
  const range =
    repMin !== null && repMax !== null && repMin !== repMax
      ? `${repMin}–${repMax}`
      : String(repMax ?? repMin ?? '?');
  if (kind === 'CIRCUIT') return `${range} lần`;
  return `${item.sets} × ${range}`;
}

export interface NextSuggestion {
  /** Short text shown under the exercise name. */
  message: string;
  /** Prefill for each set index (1-based), falling back to `defaultReps`. */
  repsForSet: (setIndex: number) => number | null;
  /** True when every set already reached the top of the rep range. */
  readyToProgress: boolean;
}

/**
 * Double-progression hint. We keep last time's reps as the starting point, nudge up
 * only when it felt easy, and flag when the whole range has been reached.
 */
export function suggestNext(item: WorkoutItem, last: SetLike[] | undefined): NextSuggestion {
  const { repMin, repMax } = item;
  const fallback = repMin ?? repMax ?? null;

  if (isTimed(item)) {
    const lastSeconds = last?.map((s) => s.seconds ?? 0).filter((n) => n > 0) ?? [];
    const best = lastSeconds.length ? Math.max(...lastSeconds) : null;
    return {
      message: best
        ? `Lần trước ${formatSeconds(best)}. Giữ mục tiêu ${formatSeconds(item.seconds as number)}.`
        : `Mục tiêu ${formatSeconds(item.seconds as number)}.`,
      repsForSet: () => null,
      readyToProgress: false,
    };
  }

  if (!last || last.length === 0) {
    return {
      message: repMin !== null && repMax !== null ? `Mục tiêu ${repMin}–${repMax} lần mỗi set.` : 'Chưa có dữ liệu buổi trước.',
      repsForSet: () => fallback,
      readyToProgress: false,
    };
  }

  const ordered = [...last].sort((a, b) => a.set_index - b.set_index);
  const repsList = ordered.map((s) => s.reps ?? 0);
  const weight = ordered.find((s) => s.weight_kg !== null)?.weight_kg ?? null;
  const summary = repsList.join(', ') + (weight ? ` @ ${weight} kg` : '');

  const reachedTop =
    repMax !== null &&
    ordered.length >= item.sets &&
    repsList.slice(0, item.sets).every((r) => r >= repMax);

  if (reachedTop) {
    return {
      message: `Lần trước ${summary}. Đã đạt tối đa ${repMax} lần ở mọi set: tăng tạ, làm chậm nhịp hoặc dùng biến thể khó hơn.`,
      repsForSet: () => repMin ?? fallback,
      readyToProgress: true,
    };
  }

  return {
    message: `Lần trước ${summary}. Giữ số lần này; chỉ thêm 1 lần nếu còn dư 2–3 lần và form chắc.`,
    repsForSet: (setIndex) => {
      const prev = ordered.find((s) => s.set_index === setIndex)?.reps ?? repsList[repsList.length - 1];
      const clamped = repMax !== null ? Math.min(prev, repMax) : prev;
      return clamped > 0 ? clamped : fallback;
    },
    readyToProgress: false,
  };
}

export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function setVolume(set: Pick<SetLike, 'reps' | 'weight_kg'>): number {
  return (set.reps ?? 0) * (set.weight_kg ?? 0);
}

/**
 * A set is a personal record when history exists and no earlier set matched or beat it
 * (same or higher weight with at least as many reps). Timed sets compare seconds.
 */
export function isPersonalRecord(
  history: Array<Pick<SetLike, 'reps' | 'seconds' | 'weight_kg'>>,
  candidate: Pick<SetLike, 'reps' | 'seconds' | 'weight_kg'>
): boolean {
  if (history.length === 0) return false;

  if ((candidate.seconds ?? 0) > 0 && (candidate.reps ?? 0) === 0) {
    const best = Math.max(...history.map((h) => h.seconds ?? 0));
    return (candidate.seconds ?? 0) > best;
  }

  const reps = candidate.reps ?? 0;
  const weight = candidate.weight_kg ?? 0;
  if (reps <= 0) return false;

  return !history.some((h) => (h.weight_kg ?? 0) >= weight && (h.reps ?? 0) >= reps);
}

export interface SessionSummary {
  totalSets: number;
  totalReps: number;
  volumeKg: number;
}

export function summarizeSets(sets: SetLike[]): SessionSummary {
  return {
    totalSets: sets.length,
    totalReps: sets.reduce((sum, s) => sum + (s.reps ?? 0), 0),
    volumeKg: Math.round(sets.reduce((sum, s) => sum + setVolume(s), 0)),
  };
}

export interface DatedValue {
  date: string; // yyyy-MM-dd
  value: number;
}

export const WEIGHT_HISTORY_DAYS = 120;

export function groupWeightByDate(metrics: BodyMetric[]) {
  const grouped = new Map<string, BodyMetric[]>();
  for (const metric of metrics) {
    if (metric.weight_kg === null) continue;
    const entries = grouped.get(metric.metric_date);
    if (entries) entries.push(metric);
    else grouped.set(metric.metric_date, [metric]);
  }
  const timestamp = (metric: BodyMetric) => metric.measured_at ? Date.parse(metric.measured_at) : -Infinity;
  return Array.from(grouped)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, entries]) => ({
      date,
      entries: entries.sort((a, b) => timestamp(b) - timestamp(a) || b.created_at.localeCompare(a.created_at)),
      value: entries.reduce((sum, entry) => sum + Number(entry.weight_kg), 0) / entries.length,
    }));
}

function dayNumber(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/**
 * Trailing average over the previous `windowDays` calendar days (inclusive).
 * Body weight swings daily, so the trend line is what matters.
 */
export function movingAverage(points: DatedValue[], windowDays = 7): DatedValue[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((p) => {
    const end = dayNumber(p.date);
    const inWindow = sorted.filter((q) => {
      const n = dayNumber(q.date);
      return n <= end && n > end - windowDays;
    });
    const avg = inWindow.reduce((s, q) => s + q.value, 0) / inWindow.length;
    return { date: p.date, value: Math.round(avg * 100) / 100 };
  });
}

/** Number of distinct dates that fall in the Monday-based week containing `today`. */
export function countSessionsThisWeek(dates: string[], today: Date): number {
  const todayIso = toIso(today);
  const monday = new Date(today);
  monday.setDate(today.getDate() - (isoWeekday(today) - 1));
  const mondayNum = dayNumber(toIso(monday));
  const todayNum = dayNumber(todayIso);
  return dates.filter((d) => {
    const n = dayNumber(d);
    return n >= mondayNum && n <= todayNum;
  }).length;
}

function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function emptyItem(): WorkoutItem {
  return {
    name: '',
    sets: 3,
    repMin: 8,
    repMax: 12,
    seconds: null,
    weightKg: null,
    restSeconds: 90,
    notes: '',
  };
}
