'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowRight, CalendarCheck, LayoutList } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { useMaintenanceItems } from '@/hooks/useMaintenance';
import { useImportantDates } from '@/hooks/useImportantDates';
import { useOpenWorkout, useRecentWorkouts, useWorkoutTemplates } from '@/hooks/useFitness';
import { useRhythmHabits, useRhythmLogs } from '@/hooks/useRhythm';
import { useLibrary } from '@/hooks/useLibrary';
import { Select } from '@/components/ui/Select';
import { TodayHeader } from '@/components/today/TodayHeader';
import { TodayTasks } from '@/components/today/TodayTasks';
import { TodayTodos } from '@/components/today/TodayTodos';
import { TodayHabits } from '@/components/today/TodayHabits';
import { TodayReading } from '@/components/today/TodayReading';
import { TodayUpcoming } from '@/components/today/TodayUpcoming';
import { TodayWorkout } from '@/components/today/TodayWorkout';
import { GoogleCalendarDaybook } from '@/components/calendar/GoogleCalendarDaybook';
import {
  chooseTodayFocus, groupMaintenanceForToday, PERSONAL_PRIORITIES,
  todayCalendarEntries, todayInVietnam, todayWorkoutPlan, TODAY_WORKOUT_SLOTS,
  type PersonalPriority, type TodayFocus,
} from '@/lib/today';

const PREFERENCE_CHANGE = 'homebase:today-priority';
const PERSONAL_SECTIONS = ['workout', 'habits', 'reading'] as const;
const minute = () => Math.floor(Date.now() / 60_000);
const noMinute = () => null;
const auto = (): PersonalPriority => 'auto';

function listenClock(update: () => void) {
  const timer = window.setInterval(update, 15_000);
  document.addEventListener('visibilitychange', update);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', update);
  };
}

function listenPreference(update: () => void) {
  window.addEventListener(PREFERENCE_CHANGE, update);
  window.addEventListener('storage', update);
  return () => {
    window.removeEventListener(PREFERENCE_CHANGE, update);
    window.removeEventListener('storage', update);
  };
}

export default function TodayPage() {
  const { user, profile, loading: authLoading } = useUser();
  const tick = useSyncExternalStore(listenClock, minute, noMinute);
  const now = tick === null ? null : new Date(tick * 60_000);
  const day = todayInVietnam(now ?? new Date());
  const preferenceKey = user ? `homebase.today.priority.${user.id}` : null;
  const priority = useSyncExternalStore(listenPreference, () => {
    try {
      const saved = preferenceKey ? localStorage.getItem(preferenceKey) : null;
      return saved && Object.hasOwn(PERSONAL_PRIORITIES, saved) ? saved as PersonalPriority : 'auto';
    } catch {
      return 'auto';
    }
  }, auto);

  const tasks = useMaintenanceItems();
  const dates = useImportantDates();
  const open = useOpenWorkout();
  const templates = useWorkoutTemplates();
  const recent = useRecentWorkouts(14);
  const habits = useRhythmHabits();
  const logs = useRhythmLogs();
  const books = useLibrary({ status: 'READING' });

  const groups = groupMaintenanceForToday(tasks.data ?? [], day.civil);
  const events = todayCalendarEntries(dates.data ?? [], day.civil);
  const plan = todayWorkoutPlan(templates.data ?? [], recent.data?.sessions ?? [], day);
  const workoutLoading = templates.isLoading || open.isLoading || recent.isLoading;
  const workoutError = templates.isError || open.isError || recent.isError;
  const logged = new Set(logs.data?.filter((log) => log.log_date === day.date).map((log) => log.habit_id));
  const pendingHabits = habits.data?.filter((habit) => habit.is_active && !logged.has(habit.id)) ?? [];
  const latestBook = books.data?.reduce<(NonNullable<typeof books.data>)[number] | undefined>((latest, book) =>
    !latest || book.updated_at > latest.updated_at ? book : latest, undefined);
  const suggestions: Partial<Record<Exclude<PersonalPriority, 'auto'>, TodayFocus>> = {};
  if (plan.next && !workoutLoading && !workoutError) {
    const slot = TODAY_WORKOUT_SLOTS[plan.next.template.slot];
    suggestions.workout = { label: slot ? `Lịch tập · ${slot}` : 'Lịch tập hôm nay', title: plan.next.template.name, href: '#today-workout', action: 'Xem buổi tập' };
  }
  if (pendingHabits.length > 0 && logs.isSuccess && habits.isSuccess) {
    suggestions.habits = { label: 'Nhịp sống', title: `${pendingHabits.length} thói quen chưa ghi nhận`, href: '#today-habits', action: 'Ghi nhận' };
  }
  if (latestBook && books.isSuccess) {
    suggestions.reading = { label: 'Đang đọc', title: latestBook.title, href: '#today-reading', action: 'Ghi số trang' };
  }

  const loading = !now || authLoading || tasks.isLoading || dates.isLoading;
  const focus = loading ? undefined : chooseTodayFocus({
    tasks: groups, events, openWorkout: open.data, personal: suggestions, priority,
    workoutLater: plan.next?.template.slot === 'EVENING' && day.hour < 17,
  });
  const order = priority === 'auto' ? PERSONAL_SECTIONS : [priority, ...PERSONAL_SECTIONS.filter((section) => section !== priority)];
  const sections = {
    workout: <TodayWorkout plan={plan} open={open.data} loading={workoutLoading} unavailable={workoutError} />,
    habits: <TodayHabits today={day.date} />,
    reading: <TodayReading />,
  };
  const hasPersonalActivity = !!open.data || plan.scheduled.length > 0 || plan.finished.length > 0
    || !!latestBook || !!habits.data?.some((habit) => habit.is_active);
  const waitingForPersonal = authLoading || workoutLoading || habits.isLoading || logs.isLoading || books.isLoading;

  const savePriority = (value: PersonalPriority) => {
    if (!preferenceKey) return;
    try {
      localStorage.setItem(preferenceKey, value);
      window.dispatchEvent(new Event(PREFERENCE_CHANGE));
    } catch {
      toast.error('Trình duyệt chưa lưu được ưu tiên.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <TodayHeader
        displayName={profile?.display_name || user?.email?.split('@')[0] || 'bạn'}
        now={now} hour={day.hour} date={day.date} focus={focus} loading={loading || waitingForPersonal}
        taskError={tasks.isError || dates.isError}
      />
      {/* Sunday wraps up this week; Monday looks back at the one just ended. */}
      {now && (day.civil.getDay() === 0 || day.civil.getDay() === 1) && (
        <Link href={day.civil.getDay() === 1 ? '/app/week?tuan=truoc' : '/app/week'} className="flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-sm font-semibold hover:bg-accent">
          <CalendarCheck aria-hidden="true" className="size-4 shrink-0 text-primary" /> Xem tổng kết tuần
          <ArrowRight aria-hidden="true" className="ml-auto size-4 shrink-0" />
        </Link>
      )}
      {now && <GoogleCalendarDaybook key={user?.id} today={day.date} now={now.getTime()} userId={user?.id} />}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-4">
          <TodayTodos today={day.date} />
          <TodayTasks groups={groups} day={day} />
        </div>
        <section aria-labelledby="today-personal-title" className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 id="today-personal-title" className="flex items-center gap-2 text-base font-bold text-foreground">
              <LayoutList aria-hidden="true" className="size-4 text-text-muted" /> Nhịp cá nhân
            </h2>
            <div className="w-43 max-w-full">
              <Select aria-label="Ưu tiên trong Nhịp cá nhân" value={priority} onChange={(event) => savePriority(event.target.value as PersonalPriority)} disabled={!user}>
                {Object.entries(PERSONAL_PRIORITIES).map(([value, label]) => <option key={value} value={value}>{value === 'auto' ? 'Theo lịch' : `Ưu tiên ${label.toLowerCase()}`}</option>)}
              </Select>
            </div>
          </div>
          {order.map((key) => <div key={key} className="border-b border-border py-3 empty:hidden last:border-0 last:pb-0">{sections[key]}</div>)}
          {!hasPersonalActivity && !waitingForPersonal && !books.isError && !habits.isError && !logs.isError && (
            <p className="pt-3 text-sm text-text-muted">Chưa có buổi tập, thói quen hoặc sách đang đọc cho hôm nay.</p>
          )}
        </section>
        <div className="min-w-0 empty:hidden lg:col-start-1 lg:row-start-2">
          <TodayUpcoming events={events} groups={groups} day={day} datesError={dates.isError} retryDates={() => void dates.refetch()} />
        </div>
      </div>
    </div>
  );
}
