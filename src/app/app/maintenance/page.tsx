'use client';

import { QuickEntry } from '@/components/layout/QuickEntry';

import { useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Search, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { addIntervalToDate, evaluateMaintenanceItem, MAINTENANCE_CATEGORIES, toISODate, type EvaluatedMaintenanceItem, type MaintenanceTemplate } from '@/lib/maintenance';
import { matchesWorkSearch, snoozeBaseDate, workDateLabel, WORK_SECTIONS, workSection, type WorkSection, type WorkView } from '@/lib/maintenanceWorkspace';
import { todayInVietnam } from '@/lib/today';
import {
  useCompleteMaintenanceItem, useCreateMaintenanceCategory, useCreateMaintenanceItem, useCreateMaintenanceItemsBulk,
  useDeleteMaintenanceItem, useMaintenanceCategories, useMaintenanceItems, useMaintenanceLogs, useUpdateMaintenanceItem,
} from '@/hooks/useMaintenance';
import { useQuickActions } from '@/hooks/useQuickActions';
import { useUser } from '@/hooks/useUser';
import type { MaintenanceItem } from '@/types/database';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { MaintenanceCard } from '@/components/maintenance/MaintenanceCard';
import { MaintenanceFormModal } from '@/components/maintenance/MaintenanceFormModal';
import { CompleteMaintenanceModal } from '@/components/maintenance/CompleteMaintenanceModal';
import { MaintenanceHistoryModal } from '@/components/maintenance/MaintenanceHistoryModal';
import { MaintenanceSnoozeModal } from '@/components/maintenance/MaintenanceSnoozeModal';
import { MaintenanceTemplatesModal } from '@/components/maintenance/MaintenanceTemplatesModal';
import { cn, formatVND } from '@/lib/utils';

const VIEWS = ['attention', 'upcoming', 'snoozed', 'paused', 'all'] as const;
const VIEW_LABELS = { ...WORK_SECTIONS, all: 'Tất cả' };
const SECTION_ORDER: WorkSection[] = ['attention', 'upcoming', 'snoozed', 'paused'];

export default function MaintenancePage() {
  const { user, loading: authLoading } = useUser();
  const { data: items = [], isLoading, isError, refetch } = useMaintenanceItems();
  const { data: logs, isError: logsError } = useMaintenanceLogs();
  const { data: categories = [], error: categoriesError } = useMaintenanceCategories();
  const createCategory = useCreateMaintenanceCategory();
  const create = useCreateMaintenanceItem();
  const bulk = useCreateMaintenanceItemsBulk();
  const update = useUpdateMaintenanceItem();
  const remove = useDeleteMaintenanceItem();
  const complete = useCompleteMaintenanceItem();
  const { quickComplete } = useQuickActions();

  const [view, setView] = useState<WorkView>('attention');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<{ item?: MaintenanceItem } | null>(null);
  const [recording, setRecording] = useState<MaintenanceItem | null>(null);
  const [historyItem, setHistoryItem] = useState<MaintenanceItem | null>(null);
  const [snoozing, setSnoozing] = useState<MaintenanceItem | null>(null);
  const [deleting, setDeleting] = useState<MaintenanceItem | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [quickSaving, setQuickSaving] = useState(false);

  const today = todayInVietnam(new Date());
  const loading = authLoading || isLoading;
  const busy = quickSaving || complete.isPending || update.isPending || remove.isPending;
  const evaluated = items.map((item) => evaluateMaintenanceItem(item, today.civil)).sort((a, b) => {
    const overdue = Number(b.urgency === 'OVERDUE') - Number(a.urgency === 'OVERDUE');
    return overdue || a.daysUntilDue - b.daysUntilDue;
  });
  const due = evaluated.filter((entry) => workSection(entry) === 'attention');
  const planned = evaluated.filter((entry) => entry.item.is_active && entry.daysUntilDue >= 0 && entry.daysUntilDue <= 30 && entry.item.estimated_cost !== null);
  const estimate = planned.reduce((sum, { item }) => sum + Number(item.estimated_cost ?? 0), 0);
  const completedMonth = logs?.filter((log) => log.done_at.slice(0, 7) === today.date.slice(0, 7)).length;
  const customCategoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const customCategoryName = (item: MaintenanceItem) => customCategoryNames.get(item.custom_category_id ?? '');
  const matching = evaluated.filter((entry) =>
    (category === 'all' || (entry.item.custom_category_id ?? entry.item.category) === category)
      && matchesWorkSearch(entry, search, customCategoryName(entry.item)),
  );
  const groups = {
    attention: matching.filter((entry) => workSection(entry) === 'attention'),
    upcoming: matching.filter((entry) => workSection(entry) === 'upcoming'),
    snoozed: matching.filter((entry) => workSection(entry) === 'snoozed'),
    paused: matching.filter((entry) => workSection(entry) === 'paused'),
  };
  const shown = view === 'all' ? SECTION_ORDER : [view];
  const shownCount = view === 'all' ? matching.length : groups[view].length;

  const saveItem = async (payload: Parameters<typeof create.mutateAsync>[0], editingId?: string) => {
    try {
      if (editingId) await update.mutateAsync({ id: editingId, updates: payload });
      else await create.mutateAsync(payload);
      setEditor(null);
      if (!editingId) { setSearch(''); setCategory('all'); setView('all'); }
      toast.success(editingId ? 'Đã cập nhật việc.' : 'Đã thêm việc định kỳ.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được việc.');
    }
  };

  const markDone = async (item: MaintenanceItem) => {
    if (busy) return;
    if (item.recurrence_mode === 'USAGE_BASED') {
      setRecording(item);
      return;
    }
    setQuickSaving(true);
    try {
      await quickComplete(item, today.date);
    } finally {
      setQuickSaving(false);
    }
  };

  const changeSnooze = async (next: string | null) => {
    if (!snoozing || update.isPending) return;
    const item = snoozing;
    if (next && next <= snoozeBaseDate(item.next_due_at, today.date)) return;
    try {
      const changed = await update.mutateAsync({ id: item.id, updates: { snoozed_until: next }, expectedUpdatedAt: item.updated_at });
      setSnoozing(null);
      toast.success(next ? `Nhắc lại vào ${workDateLabel(next)}` : 'Đã bỏ hoãn.', {
        duration: 6000,
        action: {
          label: 'Hoàn tác',
          onClick: () => {
            update.mutateAsync({ id: item.id, updates: { snoozed_until: item.snoozed_until }, expectedUpdatedAt: changed.updated_at })
              .then(() => toast.success('Đã hoàn tác.'))
              .catch(() => toast.error('Việc đã thay đổi, không thể hoàn tác lần hoãn này.'));
          },
        },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không cập nhật được ngày nhắc lại.');
    }
  };

  const toggleActive = async (item: MaintenanceItem) => {
    try {
      await update.mutateAsync({ id: item.id, updates: { is_active: !item.is_active } });
      toast.success(item.is_active ? 'Đã tạm ngưng nhắc việc.' : 'Đã theo dõi lại.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không cập nhật được việc.');
    }
  };

  const addTemplates = async (chosen: MaintenanceTemplate[]) => {
    try {
      await bulk.mutateAsync(chosen.map((template) => ({
        title: template.title,
        category: template.category,
        recurrence_mode: template.recurrence_mode,
        interval_value: template.interval_value,
        interval_unit: template.interval_unit,
        remind_before_days: template.remind_before_days,
        interval_km: template.interval_km ?? null,
        estimated_cost: template.estimated_cost ?? null,
        auto_renew: template.auto_renew ?? false,
        notes: template.notes ?? null,
        next_due_at: toISODate(addIntervalToDate(today.civil, template.interval_value, template.interval_unit)),
        is_active: true,
      })));
      setTemplatesOpen(false);
      setSearch('');
      setCategory('all');
      setView('upcoming');
      toast.success(`Đã thêm ${chosen.length} việc định kỳ.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không thêm được các mẫu.');
    }
  };

  const renderRow = (entry: EvaluatedMaintenanceItem) => (
    <li key={entry.item.id}>
      <MaintenanceCard evaluated={entry} isBusy={busy} customCategoryName={customCategoryName(entry.item)}
        onComplete={() => markDone(entry.item)}
        onRecordDetails={() => setRecording(entry.item)}
        onSnooze={() => setSnoozing(entry.item)}
        onEdit={() => setEditor({ item: entry.item })}
        onHistory={() => setHistoryItem(entry.item)}
        onToggleActive={() => toggleActive(entry.item)}
        onDelete={() => setDeleting(entry.item)} />
    </li>
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      <QuickEntry entry="task" open={() => setEditor({})} />
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h1 className="app-page-title">Việc</h1>
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={() => setTemplatesOpen(true)}><Sparkles aria-hidden="true" className="size-4" /> Dùng mẫu</Button>
          <Button size="sm" onClick={() => setEditor({})}><Plus aria-hidden="true" className="size-4" /> Thêm việc</Button>
        </div>
      </header>

      {!isError && (
        <section aria-labelledby="work-summary-title" className="relative isolate flex min-h-40 flex-col justify-center gap-4 overflow-hidden rounded-[1.75rem] bg-[#222d1b] p-5 text-white sm:min-h-49 sm:p-6">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[url('/maintenance/home-routine.webp')] bg-cover bg-[position:64%_58%]" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,#192417fc_0%,#192417df_40%,#19241764_100%)] sm:bg-[linear-gradient(90deg,#192417fa_4%,#192417d9_40%,#19241736_100%)]" />
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold text-[#e8eecb]"><CalendarClock aria-hidden="true" className="size-4" /> Việc định kỳ</p>
            <h2 id="work-summary-title" className="mt-1 text-[clamp(1.55rem,4.5vw,2.6rem)] font-bold leading-tight tracking-[-0.04em]">
              {loading ? 'Đang tải lịch việc…' : due.length ? `${due.length} việc cần làm` : 'Không còn việc cần làm ngay'}
            </h2>
          </div>
          {!loading && items.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#f4f4e3]">
              <span><strong className="tabular-nums">{due.filter((entry) => entry.urgency === 'OVERDUE').length}</strong> quá hạn</span>
              {completedMonth !== undefined && !logsError && <span><strong className="tabular-nums">{completedMonth}</strong> lượt xong tháng này</span>}
              {planned.length > 0 && <span>Dự chi 30 ngày <strong className="tabular-nums">{formatVND(estimate)}</strong></span>}
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="work-list-title" className="min-w-0 space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-5">
        <h2 id="work-list-title" className="text-lg font-bold tracking-tight text-foreground">Lịch việc của bạn</h2>
        <div role="group" aria-label="Lọc theo trạng thái việc" className="flex flex-wrap gap-1.5">
          {VIEWS.map((filter) => (
            <button key={filter} type="button" aria-pressed={view === filter} onClick={() => setView(filter)}
              className={cn('min-h-10 cursor-pointer rounded-xl px-2.5 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-ring sm:px-3', view === filter ? 'bg-[#405438] text-white dark:bg-[#d5e4af] dark:text-[#27321f]' : 'bg-secondary text-text-secondary hover:bg-accent')}>
              {VIEW_LABELS[filter]}{!loading && !isError && <span className="ml-1.5 tabular-nums opacity-80">{filter === 'all' ? matching.length : groups[filter].length}</span>}
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <div className="relative">
            <Input aria-label="Tìm việc" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm việc, tên xe hoặc nơi làm…" className="pr-10" leftIcon={<Search aria-hidden="true" className="size-4" />} />
            {search && <button type="button" aria-label="Xoá tìm kiếm" onClick={() => setSearch('')} className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center rounded-md text-text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><X aria-hidden="true" className="size-4" /></button>}
          </div>
          <Select aria-label="Danh mục việc" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="all">Mọi danh mục</option>
            {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            {MAINTENANCE_CATEGORIES.map((meta) => <option key={meta.value} value={meta.value}>{meta.label}</option>)}
          </Select>
        </div>

        {isError ? <ErrorState title="Không tải được danh sách việc" onRetry={() => refetch()} />
          : loading ? <Skeleton className="h-36 w-full rounded-xl" />
          : shownCount === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
              <CheckCircle2 aria-hidden="true" className="mx-auto size-5 text-text-muted" />
              <p className="mt-2 text-sm font-semibold">{items.length === 0 ? 'Chưa có việc định kỳ' : search || category !== 'all' ? 'Không có việc khớp bộ lọc' : `Không có việc trong mục ${VIEW_LABELS[view].toLowerCase()}`}</p>
              {items.length === 0 ? <Button variant="outline" size="sm" className="mt-3" onClick={() => setTemplatesOpen(true)}>Xem mẫu việc</Button>
                : search || category !== 'all' ? <Button variant="outline" size="sm" className="mt-3" onClick={() => { setSearch(''); setCategory('all'); }}>Xoá bộ lọc</Button>
                : view === 'attention' && groups.upcoming.length > 0 ? <Button variant="outline" size="sm" className="mt-3" onClick={() => setView('upcoming')}>Xem việc sắp tới</Button> : null}
            </div>
          ) : shown.map((section) => {
            const entries = groups[section];
            if (!entries.length) return null;
            const lists = section === 'attention' ? [
              ['Quá hạn', entries.filter((entry) => entry.urgency === 'OVERDUE')],
              ['Đến hạn hôm nay', entries.filter((entry) => entry.urgency !== 'OVERDUE' && entry.daysUntilDue === 0)],
              ['Gần mốc km', entries.filter((entry) => entry.urgency !== 'OVERDUE' && entry.daysUntilDue > 0)],
            ] as const : section === 'upcoming' ? [
              ['7 ngày tới', entries.filter((entry) => entry.daysUntilDue <= 7)],
              ['Sau 7 ngày', entries.filter((entry) => entry.daysUntilDue > 7)],
            ] as const : [[WORK_SECTIONS[section], entries]] as const;
            return lists.map(([label, rows]) => rows.length > 0 && (
              <div key={label} className="border-t border-border pt-3">
                <h3 className={cn('mb-2 text-xs font-bold text-text-muted', label === 'Quá hạn' && 'text-destructive')}>{label}</h3>
                <ul className="divide-y divide-border">{rows.map(renderRow)}</ul>
              </div>
            ));
          })}
      </section>

      {editor && <MaintenanceFormModal isOpen editingItem={editor.item} today={today.date} onClose={() => setEditor(null)}
        onSave={saveItem} isSaving={create.isPending || update.isPending}
        categories={categories} categoriesError={categoriesError?.message}
        onCreateCategory={(name) => createCategory.mutateAsync({ name, userId: user?.id ?? '' })} />}
      {recording && (
        <CompleteMaintenanceModal isOpen item={recording} initialDate={today.date} onClose={() => { if (!complete.isPending) setRecording(null); }} isSubmitting={complete.isPending}
          onSubmit={async (payload) => {
            try {
              const { updatedItem } = await complete.mutateAsync({ item: recording, ...payload });
              setRecording(null);
              toast.success(`Đã ghi nhận. Hạn tới ${workDateLabel(updatedItem.next_due_at)}.`);
            } catch (error) { toast.error(error instanceof Error ? error.message : 'Không ghi được việc đã làm.'); }
          }} />
      )}
      {historyItem && <MaintenanceHistoryModal isOpen item={historyItem} onClose={() => setHistoryItem(null)} />}
      {snoozing && <MaintenanceSnoozeModal item={snoozing} today={today.date} busy={update.isPending} onClose={() => { if (!update.isPending) setSnoozing(null); }} onSave={changeSnooze} />}
      {templatesOpen && <MaintenanceTemplatesModal busy={bulk.isPending} existingTitles={new Set(items.map((item) => item.title))} onAdd={addTemplates} onClose={() => { if (!bulk.isPending) setTemplatesOpen(false); }} />}
      {deleting && (
        <ConfirmDialog isOpen onClose={() => setDeleting(null)} isDestructive isLoading={remove.isPending} title="Xoá việc định kỳ?"
          description={`“${deleting.title}” cùng các lần đã ghi nhận sẽ bị xoá.`} confirmText="Xoá việc"
          onConfirm={async () => {
            try { await remove.mutateAsync(deleting.id); toast.success('Đã xoá việc.'); }
            catch (error) { toast.error(error instanceof Error ? error.message : 'Không xoá được việc.'); }
          }} />
      )}
    </div>
  );
}
