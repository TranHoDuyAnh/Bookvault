'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowRight, BookOpen, CalendarCheck, ChevronDown, Dumbbell, Flame, LayoutList, ShoppingBasket, Wallet, type LucideIcon } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { useMaintenanceItems } from '@/hooks/useMaintenance';
import { useImportantDates } from '@/hooks/useImportantDates';
import { useOpenWorkout, useRecentWorkoutSessions, useWorkoutTemplates } from '@/hooks/useFitness';
import { useRhythmHabits, useRhythmLogs } from '@/hooks/useRhythm';
import { useLibrary } from '@/hooks/useLibrary';
import { useTodayPanels } from '@/hooks/useTodayPanels';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TodayHeader } from '@/components/today/TodayHeader';
import { TodayTasks } from '@/components/today/TodayTasks';
import { TodayTodos } from '@/components/today/TodayTodos';
import { TodayHabits } from '@/components/today/TodayHabits';
import { TodayReading } from '@/components/today/TodayReading';
import { TodayUpcoming } from '@/components/today/TodayUpcoming';
import { TodayWorkout } from '@/components/today/TodayWorkout';
import { GoogleCalendarDaybook } from '@/components/calendar/GoogleCalendarDaybook';
import type { TodayPanel } from '@/lib/todayPanels';
import { cn } from '@/lib/utils';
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

function TodayShortcut({ href, label, icon: Icon }: { href: string; label: string; icon: LucideIcon }) {
  return (
    <Link href={href} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-border bg-card px-3 text-sm font-semibold hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring sm:px-4">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-primary"><Icon aria-hidden="true" className="size-4" /></span>
      {label}
      <ArrowRight aria-hidden="true" className="ml-auto size-4 shrink-0 text-text-muted" />
    </Link>
  );
}

export default function TodayPage() {
  const { user, profile, loading: authLoading } = useUser();
  const { panels } = useTodayPanels(user?.id);
  const [expanded, setExpanded] = useState(false);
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
  const recent = useRecentWorkoutSessions(14);
  const habits = useRhythmHabits();
  const logs = useRhythmLogs(day.date);
  const books = useLibrary({ status: 'READING' });

  const groups = groupMaintenanceForToday(tasks.data ?? [], day.civil);
  const events = todayCalendarEntries(dates.data ?? [], day.civil);
  const plan = todayWorkoutPlan(templates.data ?? [], recent.data ?? [], day);
  const workoutLoading = templates.isLoading || open.isLoading || recent.isLoading;
  const workoutError = templates.isError || open.isError || recent.isError;
  const logged = new Set(logs.data?.map((log) => log.habit_id));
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
  const unpinnedPersonal = order.filter((section) => !panels.includes(section));
  const waitingForPersonal = authLoading || workoutLoading || habits.isLoading || logs.isLoading || books.isLoading;
  const sections = {
    workout: workoutLoading || open.data || plan.scheduled.length || plan.finished.length
      ? <TodayWorkout plan={plan} open={open.data} loading={workoutLoading} unavailable={workoutError} /> : null,
    habits: habits.isLoading || logs.isLoading || habits.isError || logs.isError || habits.data?.some((habit) => habit.is_active)
      ? <TodayHabits today={day.date} /> : null,
    reading: books.isLoading || books.isError || latestBook ? <TodayReading /> : null,
  };
  const personalCard = (section: keyof typeof sections, fallback: ReactNode) => sections[section]
    ? <div className="rounded-2xl border border-border bg-card p-3 sm:p-4">{sections[section]}</div>
    : fallback;
  const todaySections: Record<TodayPanel, ReactNode> = {
    calendar: now && <GoogleCalendarDaybook key={user?.id} today={day.date} now={now.getTime()} userId={user?.id} />,
    todos: <TodayTodos today={day.date} compact />,
    meals: <TodayShortcut href="/app/meals" label="Đi chợ" icon={ShoppingBasket} />,
    money: <TodayShortcut href="/app/money?add=money" label="Ghi thu chi" icon={Wallet} />,
    maintenance: <TodayTasks groups={groups} day={day} />,
    workout: personalCard('workout', <TodayShortcut href="/app/fitness" label="Mở sổ tập" icon={Dumbbell} />),
    habits: personalCard('habits', <TodayShortcut href="/app/rhythm" label="Mở Nhịp sống" icon={Flame} />),
    reading: personalCard('reading', <TodayShortcut href="/app/library" label="Mở Tủ sách" icon={BookOpen} />),
  };
  const dueCount = panels.includes('maintenance') ? 0 : groups.overdue.length + groups.today.length;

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
    <div className="space-y-3 sm:space-y-4">
      <TodayHeader
        displayName={profile?.display_name || user?.email?.split('@')[0] || 'bạn'}
        now={now} hour={day.hour} date={day.date} focus={focus} loading={loading || waitingForPersonal}
        taskError={tasks.isError || dates.isError}
      />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" aria-label="Mục ưu tiên" role="group">
        {panels.map((panel, index) => (
          <div key={panel} className={cn('min-w-0 empty:hidden', index === 0 && 'lg:col-span-2')}>{todaySections[panel]}</div>
        ))}
      </div>
      <Button type="button" variant="outline" aria-expanded={expanded} aria-controls="today-more"
        className="min-h-11 w-full justify-between rounded-2xl sm:[@media(hover:hover)_and_(pointer:fine)]:hidden lg:hidden"
        onClick={() => setExpanded(!expanded)}>
        <span>{expanded ? 'Thu gọn' : 'Xem thêm'}</span>
        {!expanded && dueCount > 0 && <span className="ml-auto text-xs text-text-muted">{dueCount} việc định kỳ cần chú ý</span>}
        <ChevronDown aria-hidden="true" className={cn('size-4', expanded && 'rotate-180')} />
      </Button>
      <div id="today-more" className={cn('items-start gap-3 sm:[@media(hover:hover)_and_(pointer:fine)]:grid lg:grid',
        expanded ? 'grid' : 'hidden', unpinnedPersonal.length > 0 && 'lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]')}>
        <div className="min-w-0 space-y-3">
          {!panels.includes('calendar') && todaySections.calendar}
          {!panels.includes('todos') && todaySections.todos}
          {!panels.includes('maintenance') && todaySections.maintenance}
          <TodayUpcoming events={events} groups={groups} day={day} datesError={dates.isError} retryDates={() => void dates.refetch()} />
          {now && (day.civil.getDay() === 0 || day.civil.getDay() === 1) && (
            <TodayShortcut href={day.civil.getDay() === 1 ? '/app/week?tuan=truoc' : '/app/week'} icon={CalendarCheck} label="Xem tổng kết tuần" />
          )}
        </div>
        {unpinnedPersonal.length > 0 && (
          <section aria-labelledby="today-personal-title" className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-5">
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
            {unpinnedPersonal.map((key) => <div key={key} className="border-b border-border py-3 empty:hidden last:border-0 last:pb-0">{sections[key]}</div>)}
            {!waitingForPersonal && !unpinnedPersonal.some((key) => sections[key]) && (
              <p className="pt-3 text-sm text-text-muted">Chưa có mục nào cần ghi nhận thêm hôm nay.</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
