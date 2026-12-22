'use client';

import { Suspense, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQueries } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { BookOpen, Dumbbell, Flame, Wallet, Wrench, type LucideIcon } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useRecentWorkouts } from '@/hooks/useFitness';
import { useLibrary } from '@/hooks/useLibrary';
import { useMaintenanceItems, useMaintenanceLogs } from '@/hooks/useMaintenance';
import { useMoney } from '@/hooks/useMoney';
import { useRhythmHabits, useRhythmLogs } from '@/hooks/useRhythm';
import { useUser } from '@/hooks/useUser';
import { formatMoney, summarizeMoney } from '@/lib/money';
import { summarizeRhythmWeek } from '@/lib/rhythm';
import { groupMaintenanceForToday } from '@/lib/today';
import { cn } from '@/lib/utils';
import { vietnamDateKey } from '@/lib/vietnamCalendar';
import { between, readingDays, weekRange, type WeekRange } from '@/lib/week';
import { getMoneyEntries } from '@/services/money';

const shortDate = (date: string) => format(parseISO(date), 'dd/MM');

function subscribeToDate(update: () => void) {
  const timer = window.setInterval(update, 30_000);
  document.addEventListener('visibilitychange', update);
  return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
}

export default function WeekPage() {
  return <Suspense fallback={null}><WeekReview /></Suspense>;
}

function WeekReview() {
  const today = useSyncExternalStore(subscribeToDate, vietnamDateKey, () => null);
  const last = useSearchParams().get('tuan') === 'truoc';
  const range = today ? weekRange(today, last ? 1 : 0) : null;

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="app-page-title">Tổng kết tuần</h1>
          {range && <p className="text-sm text-text-muted">{shortDate(range.from)} – {shortDate(range.to)}</p>}
        </div>
        <nav aria-label="Chọn tuần" className="flex gap-1 rounded-2xl border border-border bg-card p-1">
          {[{ label: 'Tuần này', href: '/app/week', active: !last }, { label: 'Tuần trước', href: '/app/week?tuan=truoc', active: last }].map(({ label, href, active }) => (
            <Link key={href} href={href} replace aria-current={active ? 'page' : undefined}
              className={cn('inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold', active ? 'bg-primary text-primary-foreground' : 'text-text-secondary hover:bg-accent')}>
              {label}
            </Link>
          ))}
        </nav>
      </header>

      {!range ? <Skeleton className="h-48 w-full rounded-3xl" /> : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          <Spending range={range} />
          <Tasks range={range} />
          <Workouts range={range} />
          <Habits range={range} />
          <Reading range={range} />
        </div>
      )}
    </div>
  );
}

function Section({ title, icon: Icon, href, query, children }: {
  title: string;
  icon: LucideIcon;
  href: string;
  query: { loading: boolean; error: boolean; retry: () => void };
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="min-w-0 space-y-2 rounded-3xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold"><Icon aria-hidden="true" className="size-4 text-text-muted" /> {title}</h2>
        <Link href={href} className="inline-flex min-h-10 items-center text-xs font-medium text-text-muted hover:text-foreground">Mở</Link>
      </div>
      {query.error ? <ErrorState title="Không tải được dữ liệu" onRetry={query.retry} />
        : query.loading ? <Skeleton className="h-20 w-full" /> : children}
    </section>
  );
}

const Big = ({ children }: { children: ReactNode }) => <p className="text-2xl font-bold tracking-tight tabular-nums">{children}</p>;
const Note = ({ children }: { children: ReactNode }) => <p className="text-sm text-text-muted">{children}</p>;
const Row = ({ label, value }: { label: string; value: string }) => (
  <li className="flex items-center justify-between gap-3 py-2 text-sm">
    <span className="min-w-0 wrap-break-word">{label}</span>
    <span className="shrink-0 tabular-nums text-text-secondary">{value}</span>
  </li>
);

function Spending({ range }: { range: WeekRange }) {
  const { user } = useUser();
  const { categories } = useMoney(null, null);
  // A week and the one before it can touch two months.
  const months = [...new Set([range.previousFrom, range.from, range.end].map((date) => date.slice(0, 7)))];
  const results = useQueries({
    queries: months.map((month) => ({
      queryKey: ['money-entries', user?.id, month],
      queryFn: () => getMoneyEntries(user!.id, month),
      enabled: !!user,
      retry: false,
    })),
  });
  const entries = results.flatMap(({ data }) => data ?? []);
  const week = summarizeMoney(entries.filter((entry) => between(entry.entry_date, range.from, range.end)));
  const before = summarizeMoney(entries.filter((entry) => between(entry.entry_date, range.previousFrom, range.previousEnd))).totals.EXPENSE;
  const change = week.totals.EXPENSE - before;
  const names = new Map(categories.data?.map(({ id, name }) => [id, name]));
  const top = [...week.byCategory.EXPENSE].sort(([, a], [, b]) => (a < b ? 1 : a > b ? -1 : 0)).slice(0, 3);

  return (
    <Section title="Chi tiêu" icon={Wallet} href="/app/money" query={{
      loading: !categories.isSuccess || results.some((result) => !result.isSuccess),
      error: categories.isError || results.some((result) => result.isError),
      retry: () => { void categories.refetch(); results.forEach((result) => void result.refetch()); },
    }}>
      <Big>{formatMoney(week.totals.EXPENSE)}</Big>
      <Note>
        {change === BigInt(0) ? 'Bằng cùng kỳ tuần trước' : `${change > 0 ? 'Nhiều hơn' : 'Ít hơn'} cùng kỳ tuần trước ${formatMoney(change > 0 ? change : -change)}`}
        {week.totals.INCOME > 0 && ` · Thu ${formatMoney(week.totals.INCOME)}`}
      </Note>
      {top.length > 0 && <ul className="divide-y divide-border">{top.map(([id, amount]) => <Row key={id} label={names.get(id) ?? 'Khác'} value={formatMoney(amount)} />)}</ul>}
    </Section>
  );
}

function Tasks({ range }: { range: WeekRange }) {
  const items = useMaintenanceItems();
  const logs = useMaintenanceLogs();
  const done = logs.data?.filter((log) => between(log.done_at, range.from, range.end)) ?? [];
  const overdue = groupMaintenanceForToday(items.data ?? [], parseISO(vietnamDateKey())).overdue;
  const titles = new Map(items.data?.map(({ id, title }) => [id, title]));

  return (
    <Section title="Việc" icon={Wrench} href="/app/maintenance" query={{
      loading: !items.isSuccess || !logs.isSuccess,
      error: items.isError || logs.isError,
      retry: () => { void items.refetch(); void logs.refetch(); },
    }}>
      <Big>{done.length} lượt xong</Big>
      {done.length > 0 && <ul className="divide-y divide-border">{done.slice(0, 5).map((log) => <Row key={log.id} label={titles.get(log.item_id) ?? 'Việc đã xoá'} value={shortDate(log.done_at.slice(0, 10))} />)}</ul>}
      <p className={cn('text-sm', overdue.length ? 'font-semibold text-destructive' : 'text-text-muted')}>
        {overdue.length ? `Đang trễ: ${overdue.map(({ item }) => item.title).join(', ')}` : 'Hiện không có việc nào trễ.'}
      </p>
    </Section>
  );
}

function Workouts({ range }: { range: WeekRange }) {
  const recent = useRecentWorkouts(60);
  const sessions = recent.data?.sessions.filter((session) => between(session.session_date, range.from, range.end)) ?? [];

  return (
    <Section title="Tập luyện" icon={Dumbbell} href="/app/fitness" query={{ loading: !recent.isSuccess, error: recent.isError, retry: () => void recent.refetch() }}>
      <Big>{sessions.length} buổi</Big>
      {sessions.length ? <ul className="divide-y divide-border">{sessions.map((session) => <Row key={session.id} label={session.name} value={shortDate(session.session_date)} />)}</ul>
        : <Note>Chưa có buổi nào hoàn thành.</Note>}
    </Section>
  );
}

function Habits({ range }: { range: WeekRange }) {
  const habits = useRhythmHabits();
  const logs = useRhythmLogs();
  const rows = summarizeRhythmWeek(habits.data?.filter((habit) => habit.is_active) ?? [], logs.data ?? [], range.from, range.end);

  return (
    <Section title="Thói quen" icon={Flame} href="/app/rhythm" query={{
      loading: !habits.isSuccess || !logs.isSuccess,
      error: habits.isError || logs.isError,
      retry: () => { void habits.refetch(); void logs.refetch(); },
    }}>
      {rows.length ? (
        <>
          <Big>{rows.filter((row) => row.done >= row.target).length}/{rows.length} đạt mục tiêu</Big>
          <ul className="divide-y divide-border">{rows.map(({ habit, done, target }) => <Row key={habit.id} label={habit.title} value={`${done}/${target} ngày`} />)}</ul>
        </>
      ) : <Note>Chưa có thói quen nào.</Note>}
    </Section>
  );
}

// Days come from the ticks in Nhịp sống, pages from where each book stands now; no page history is kept.
function Reading({ range }: { range: WeekRange }) {
  const library = useLibrary();
  const habits = useRhythmHabits();
  const logs = useRhythmLogs();
  const days = readingDays(habits.data ?? [], logs.data ?? [], range.from, range.end);
  const finished = library.data?.filter((book) => between(book.finished_reading_at, range.from, range.end)) ?? [];
  const reading = library.data?.filter((book) => book.status === 'READING') ?? [];
  const pages = (page: number, total: number | null) => `Đã đọc ${total ? `${page}/${total}` : page} trang`;

  return (
    <Section title="Đọc sách" icon={BookOpen} href="/app/library" query={{
      loading: !library.isSuccess || !habits.isSuccess || !logs.isSuccess,
      error: library.isError || habits.isError || logs.isError,
      retry: () => { void library.refetch(); void habits.refetch(); void logs.refetch(); },
    }}>
      {days === null ? <Note>Thêm thói quen “Đọc sách” trong <Link href="/app/rhythm" className="font-semibold text-primary hover:underline">Nhịp sống</Link> để đếm ngày đọc.</Note>
        : <Big>{days} ngày có đọc</Big>}
      {finished.length + reading.length > 0 ? (
        <ul className="divide-y divide-border">
          {finished.map((book) => <Row key={book.id} label={book.title} value="Đọc xong" />)}
          {reading.map((book) => <Row key={book.id} label={book.title} value={pages(book.current_page, book.total_pages)} />)}
        </ul>
      ) : <Note>Chưa có cuốn nào đang đọc.</Note>}
    </Section>
  );
}
