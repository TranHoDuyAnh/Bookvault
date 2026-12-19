'use client';

import { useState } from 'react';
import { addMonths, format, parseISO, startOfMonth } from 'date-fns';
import { Bell, CalendarHeart, Plus, Search, X } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useUser } from '@/hooks/useUser';
import { useCreateImportantDate, useDeleteImportantDate, useImportantDates, useUpdateImportantDate } from '@/hooks/useImportantDates';
import { DATE_CATEGORIES, buildMonthCalendar, dateAgenda, formatDaysLabel, importantDateReminders } from '@/lib/dates';
import { calendarDateLabel, formatLunarFields, vietnamDateKey, vietnamLunarDate } from '@/lib/vietnamCalendar';
import { fold } from '@/lib/search';
import type { DateCategory, ImportantDate } from '@/types/database';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { DateCalendar } from '@/components/dates/DateCalendar';
import { ImportantDateCard } from '@/components/dates/ImportantDateCard';
import { DateEditor } from '@/components/dates/DateEditor';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { cn } from '@/lib/utils';

const SCOPES = { upcoming: 'Sắp tới', month: 'Trong tháng', all: 'Tất cả' } as const;
type Scope = keyof typeof SCOPES | 'day';

export default function ImportantDatesPage() {
  const { loading: authLoading } = useUser();
  const query = useImportantDates();
  const create = useCreateImportantDate();
  const update = useUpdateImportantDate();
  const remove = useDeleteImportantDate();
  const [month, setMonth] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>('upcoming');
  const [day, setDay] = useState<string | null>(null);
  const [category, setCategory] = useState<DateCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(8);
  const [editor, setEditor] = useState<{ item?: ImportantDate; initial?: string } | null>(null);
  const [deleting, setDeleting] = useState<ImportantDate | null>(null);

  const today = vietnamDateKey();
  const civil = parseISO(today);
  const currentMonth = format(startOfMonth(civil), 'yyyy-MM-dd');
  const grid = buildMonthCalendar(month ?? currentMonth);
  const loading = authLoading || query.isLoading;
  const entries = query.data ?? [];
  const agenda = dateAgenda(entries, civil);
  const nearest = agenda.find((occurrence) => occurrence.days >= 0);
  const lunarToday = vietnamLunarDate(today);
  const lunarSelected = day ? vietnamLunarDate(day) : null;
  const reminders = importantDateReminders(entries, civil, 'bell');
  const normalized = fold(search);
  const matches = entries.filter((entry) => (category === 'all' || entry.category === category) && (
    !normalized || normalized.split(/\s+/).every((word) =>
      fold([entry.title, entry.person_name, entry.notes].filter(Boolean).join(' ')).includes(word)
    )
  ));
  const matchIds = new Set(matches.map((entry) => entry.id));
  const monthAgenda = dateAgenda(matches, parseISO(grid.cells[0])).filter(({ date }) => date >= grid.cells[0] && date <= grid.cells[grid.cells.length - 1]);
  const markers = new Map<string, number>();
  for (const { date } of monthAgenda) markers.set(date, (markers.get(date) ?? 0) + 1);
  const filteredAgenda = agenda.filter(({ entry }) => matchIds.has(entry.id));
  const results = scope === 'day' ? monthAgenda.filter(({ date }) => date === day)
    : scope === 'month' ? monthAgenda.filter(({ date }) => date >= grid.first && date <= grid.last)
    : scope === 'upcoming' ? filteredAgenda.filter(({ date }) => date >= today)
    : [...filteredAgenda.filter(({ date }) => date >= today), ...filteredAgenda.filter(({ date }) => date < today).reverse()];

  const pickDay = (date: string) => {
    setDay(date);
    setMonth(format(startOfMonth(parseISO(date)), 'yyyy-MM-dd'));
    setScope('day');
    setLimit(8);
  };
  const revealAgenda = () => document.getElementById('date-agenda')?.scrollIntoView({ block: 'start' });
  const pickCalendarDay = (date: string, pointer: boolean) => {
    pickDay(date);
    if (pointer && !window.matchMedia('(min-width: 64rem)').matches) revealAgenda();
  };
  const changeMonth = (offset: number) => {
    setMonth(format(addMonths(parseISO(grid.first), offset), 'yyyy-MM-dd'));
    setDay(null);
    setScope('month');
    setLimit(8);
  };
  const save = async (payload: Partial<ImportantDate>) => {
    try {
      if (editor?.item) await update.mutateAsync({ id: editor.item.id, updates: payload });
      else await create.mutateAsync(payload);
      setEditor(null);
      if (!editor?.item) {
        setCategory('all');
        setSearch('');
        setScope('all');
        setLimit(8);
      }
      toast.success(editor?.item ? 'Đã cập nhật ngày quan trọng.' : 'Đã thêm ngày quan trọng.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được sự kiện.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-[clamp(1.45rem,4vw,2.3rem)] font-bold leading-tight tracking-[-0.04em]">Ngày quan trọng</h1>
        <div className="flex shrink-0 items-center gap-1">
          <Link href="/app/settings#push" aria-label="Cài đặt thông báo thiết bị" title="Cài đặt thông báo thiết bị" className={buttonVariants({ size: 'icon', variant: 'ghost', className: 'size-9' })}><Bell aria-hidden="true" className="size-4" /></Link>
          <Button size="sm" onClick={() => setEditor({})}><Plus aria-hidden="true" className="size-4" /> Thêm ngày</Button>
        </div>
      </header>

      <section aria-labelledby="dates-spotlight-title" className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#36213a] px-5 py-5 text-[#fff2f9] sm:px-7 sm:py-6">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#89577a_0%,transparent_70%)]" />
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-semibold text-[#f1cfe6]"><CalendarHeart aria-hidden="true" className="size-4" /> {nearest ? 'Mốc gần nhất' : 'Lịch của bạn'}</p>
            <h2 id="dates-spotlight-title" className="mt-1 wrap-break-word text-[clamp(1.6rem,4.4vw,2.8rem)] font-bold leading-tight tracking-[-0.035em] [font-family:Georgia,serif]">
              {nearest?.entry.title ?? (loading ? 'Đang tải lịch…' : 'Những ngày đáng nhớ')}
            </h2>
            {nearest && (
              <button type="button" onClick={() => { setCategory('all'); setSearch(''); pickDay(nearest.date); revealAgenda(); }}
                className="mt-1 inline-flex min-h-10 cursor-pointer flex-wrap items-center gap-1 text-sm font-semibold text-[#ffe1ef] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-white">
                <time dateTime={nearest.date}>{calendarDateLabel(nearest.date)}</time> · {formatDaysLabel(nearest.days)}
              </button>
            )}
          </div>
          <div className="rounded-2xl border border-white/15 bg-black/15 px-4 py-3">
            <p className="text-xs font-medium text-[#f1cfe6]">Hôm nay</p>
            <p className="mt-1 text-sm font-semibold text-white"><time dateTime={today}>{calendarDateLabel(today)}</time>{lunarToday && ` · ${formatLunarFields(lunarToday)}`}</p>
            {reminders.length > 0 && <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#f5d9f0]"><Bell aria-hidden="true" className="size-3.5" /> {reminders.length} sự kiện đang nhắc</p>}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.07fr)]">
        <DateCalendar month={grid.first} grid={grid} today={today} selected={day} events={markers} onMove={changeMonth} onSelect={pickCalendarDay} onToday={() => pickDay(today)} />
        <section id="date-agenda" aria-labelledby="date-agenda-title" className="min-w-0 scroll-mt-20 space-y-3 rounded-3xl border border-border bg-card p-4 sm:p-5">
          <h2 id="date-agenda-title" aria-live="polite" className="text-base font-bold text-foreground">{scope === 'day' && day ? `Ngày ${calendarDateLabel(day)}` : 'Sự kiện'}</h2>
          {scope === 'day' && lunarSelected && <p className="text-xs text-text-muted">{formatLunarFields(lunarSelected)}</p>}
          <div role="group" aria-label="Lọc khoảng sự kiện" className="flex flex-wrap gap-1.5">
            {(Object.entries(SCOPES) as [keyof typeof SCOPES, string][]).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={scope === value} onClick={() => { setScope(value); setDay(null); setLimit(8); }}
                className={cn('min-h-10 cursor-pointer rounded-xl px-2.5 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-ring', scope === value ? 'bg-[#733e64] text-white dark:bg-[#f0c2e0] dark:text-[#38152e]' : 'bg-secondary text-text-secondary hover:bg-accent')}>{label}</button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem] lg:grid-cols-1 xl:grid-cols-[minmax(0,1fr)_9.5rem]">
            <div className="relative">
              <Input aria-label="Tìm sự kiện" value={search} onChange={(event) => { setSearch(event.target.value); setLimit(8); }} placeholder="Tìm tên, người liên quan…" leftIcon={<Search aria-hidden="true" className="size-4" />} className="pr-10" />
              {search && <button type="button" aria-label="Xoá tìm kiếm" onClick={() => setSearch('')} className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center rounded-md text-text-muted hover:text-foreground"><X aria-hidden="true" className="size-4" /></button>}
            </div>
            <Select aria-label="Loại sự kiện" value={category} onChange={(event) => { setCategory(event.target.value as DateCategory | 'all'); setLimit(8); }}>
              <option value="all">Mọi loại</option>
              {Object.entries(DATE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </div>
          {loading ? <Skeleton className="h-24 w-full rounded-xl" /> : query.isError ? <ErrorState title="Không tải được sự kiện" onRetry={() => query.refetch()} />
            : results.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-4">
                <p className="text-sm text-text-muted">{search || category !== 'all' ? 'Không có sự kiện khớp bộ lọc.' : scope === 'day' ? 'Ngày này chưa có sự kiện.' : 'Chưa có sự kiện trong mục này.'}</p>
                {search || category !== 'all'
                  ? <Button size="sm" variant="ghost" onClick={() => { setSearch(''); setCategory('all'); }}>Xoá bộ lọc</Button>
                  : <Button size="sm" variant="ghost" onClick={() => setEditor({ initial: day ?? undefined })}><Plus aria-hidden="true" className="size-4" /> Thêm sự kiện</Button>}
              </div>
            ) : (
              <div>
                {results.slice(0, limit).map((occurrence) => (
                  <ImportantDateCard key={occurrence.entry.id} occurrence={occurrence} today={today} onEdit={() => setEditor({ item: occurrence.entry })} onDelete={() => setDeleting(occurrence.entry)} />
                ))}
                {results.length > limit && <Button size="sm" variant="outline" onClick={() => setLimit(limit + 8)}>Xem thêm sự kiện</Button>}
              </div>
            )}
        </section>
      </div>

      {editor && <DateEditor item={editor.item} initialDate={editor.initial} today={today} busy={create.isPending || update.isPending} onClose={() => { if (!create.isPending && !update.isPending) setEditor(null); }} onSave={save} />}
      {deleting && <ConfirmDialog isOpen isDestructive isLoading={remove.isPending} title="Xoá ngày quan trọng?" description={`Xoá sự kiện “${deleting.title}” và lịch nhắc của sự kiện này.`} confirmText="Xoá sự kiện" onClose={() => setDeleting(null)} onConfirm={async () => {
        try { await remove.mutateAsync(deleting.id); toast.success('Đã xoá ngày quan trọng.'); }
        catch (error) { toast.error(error instanceof Error ? error.message : 'Không xoá được sự kiện.'); }
      }} />}
    </div>
  );
}
