import { addDays, format, parseISO } from 'date-fns';
import { daysUntilOccurrence } from './dates.ts';
import { evaluateMaintenanceItem, type EvaluatedMaintenanceItem } from './maintenance.ts';
import type { ImportantDate, MaintenanceItem, WorkoutSession, WorkoutTemplate } from '../types/database.ts';

const vietnamDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});
const vietnamHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23',
});

export function todayInVietnam(now: Date) {
  const date = vietnamDay.format(now);
  return { date, civil: parseISO(date), hour: Number(vietnamHour.format(now)) };
}

export interface TaskGroups {
  overdue: EvaluatedMaintenanceItem[];
  today: EvaluatedMaintenanceItem[];
  soon: EvaluatedMaintenanceItem[];
}

/** Use the effective date for snoozed tasks and the due window for dated work. */
export function groupMaintenanceForToday(
  items: MaintenanceItem[],
  today: Date = new Date(),
  soonWindowDays = 7
): TaskGroups {
  const evaluated = items.map((item) => evaluateMaintenanceItem(item, today));
  const byDue = (a: EvaluatedMaintenanceItem, b: EvaluatedMaintenanceItem) => a.daysUntilDue - b.daysUntilDue;
  return {
    overdue: evaluated.filter((item) => item.urgency === 'OVERDUE').sort(byDue),
    today: evaluated.filter((item) => item.urgency === 'DUE_SOON' && item.daysUntilDue === 0),
    soon: evaluated.filter((item) =>
      item.urgency !== 'PAUSED' && item.urgency !== 'OVERDUE'
      && item.daysUntilDue > 0 && item.daysUntilDue <= soonWindowDays
    ).sort(byDue),
  };
}

export function todayCalendarEntries(entries: ImportantDate[], civil: Date, windowDays = 14) {
  return entries.flatMap((entry) => {
    const days = daysUntilOccurrence(entry.event_date, entry.is_recurring, civil);
    if (days === null || days < 0 || days > windowDays) return [];
    return [{ entry, days, date: format(addDays(civil, days), 'yyyy-MM-dd') }];
  }).sort((a, b) => a.days - b.days);
}

const SLOT_ORDER = { MORNING: 0, ANY: 1, EVENING: 2 } as const;
export const TODAY_WORKOUT_SLOTS = { MORNING: 'Sáng', EVENING: 'Tối', ANY: '' } as const;

export function todayWorkoutPlan(templates: WorkoutTemplate[], sessions: WorkoutSession[], day: ReturnType<typeof todayInVietnam>) {
  const weekday = day.civil.getDay() || 7;
  const finished = sessions.filter((session) => session.session_date === day.date && session.finished_at);
  const scheduled = templates.filter((template) => template.is_active && template.weekdays.includes(weekday))
    .sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot])
    .map((template) => ({ template, completed: finished.find((session) => session.template_id === template.id) }));
  const available = scheduled.filter(({ completed, template }) => !completed && (template.slot !== 'MORNING' || day.hour < 12));
  const next = available.find(({ template }) => day.hour >= 17 && template.slot === 'EVENING') ?? available[0];
  return { scheduled, finished, next };
}

export const PERSONAL_PRIORITIES = { auto: 'Theo lịch', workout: 'Tập luyện', habits: 'Thói quen', reading: 'Đọc sách' } as const;
export type PersonalPriority = keyof typeof PERSONAL_PRIORITIES;

export interface TodayFocus {
  label: string;
  title: string;
  href: string;
  action: string;
}

export function chooseTodayFocus({
  tasks, events, openWorkout, personal, priority, workoutLater = false,
}: {
  tasks: TaskGroups;
  events: ReturnType<typeof todayCalendarEntries>;
  openWorkout?: WorkoutSession | null;
  personal: Partial<Record<Exclude<PersonalPriority, 'auto'>, TodayFocus>>;
  priority: PersonalPriority;
  workoutLater?: boolean;
}): TodayFocus | undefined {
  const late = tasks.overdue[0];
  if (late) return { label: 'Việc quá hạn', title: late.item.title, href: '#today-actions', action: 'Xem việc' };
  const event = events.find((entry) => entry.days === 0);
  if (event) return { label: 'Ngày quan trọng hôm nay', title: event.entry.title, href: '#today-events', action: 'Xem ngày quan trọng' };
  const due = tasks.today[0];
  if (due) return { label: 'Đến hạn hôm nay', title: due.item.title, href: '#today-actions', action: 'Xem việc' };
  if (openWorkout) return { label: 'Buổi tập đang dở', title: openWorkout.name, href: `/app/fitness/session/${openWorkout.id}`, action: 'Tiếp tục tập' };
  if (priority !== 'auto' && personal[priority]) return personal[priority];
  return (workoutLater ? undefined : personal.workout) ?? personal.habits ?? personal.reading ?? personal.workout;
}
