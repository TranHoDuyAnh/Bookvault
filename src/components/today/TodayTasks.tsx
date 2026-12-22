'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { CheckCircle2, ListChecks } from 'lucide-react';
import { useMaintenanceCategories, useMaintenanceItems, useCompleteMaintenanceItem } from '@/hooks/useMaintenance';
import { useQuickActions } from '@/hooks/useQuickActions';
import { groupMaintenanceForToday, todayInVietnam, type TaskGroups } from '@/lib/today';
import { snoozeBaseDate } from '@/lib/maintenanceWorkspace';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { CompleteMaintenanceModal } from '@/components/maintenance/CompleteMaintenanceModal';
import { TaskRow } from './TaskRow';
import type { EvaluatedMaintenanceItem } from '@/lib/maintenance';
import type { MaintenanceItem } from '@/types/database';

function Group({
  label, danger, entries, renderRow,
}: {
  label: string;
  danger?: boolean;
  entries: EvaluatedMaintenanceItem[];
  renderRow: (entry: EvaluatedMaintenanceItem) => React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  if (entries.length === 0) return null;
  return (
    <div>
      <h3 className={cn('px-4 pb-1 pt-3 text-xs font-bold text-text-muted', danger && 'text-destructive')}>
        {label} <span className="ml-1 tabular-nums">{entries.length}</span>
      </h3>
      <ul className="mx-1 divide-y divide-border">{(expanded ? entries : entries.slice(0, 3)).map(renderRow)}</ul>
      {entries.length > 3 && (
        <Button type="button" variant="ghost" size="sm" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="mx-3">
          {expanded ? 'Thu gọn' : `Xem thêm ${entries.length - 3} việc`}
        </Button>
      )}
    </div>
  );
}

export function TodayTasks({
  bare = false, period = 'today', groups: suppliedGroups, day: suppliedDay,
}: {
  bare?: boolean;
  period?: 'today' | 'upcoming';
  groups?: TaskGroups;
  day?: ReturnType<typeof todayInVietnam>;
}) {
  const { data: items = [], isLoading, isError, refetch } = useMaintenanceItems();
  const { data: categories = [] } = useMaintenanceCategories();
  const customCategoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const { quickComplete, quickSnooze } = useQuickActions();
  const completeMutation = useCompleteMaintenanceItem();
  const headingId = useId();
  const [detailItem, setDetailItem] = useState<MaintenanceItem | null>(null);
  const [saving, setSaving] = useState(false);
  const day = suppliedDay ?? todayInVietnam(new Date());
  const groups = suppliedGroups ?? groupMaintenanceForToday(items, day.civil);
  const upcoming = period === 'upcoming';
  const visibleCount = upcoming ? groups.soon.length : groups.overdue.length + groups.today.length + (bare ? groups.soon.length : 0);

  const run = async (action: () => Promise<void>) => {
    if (saving) return;
    setSaving(true);
    try {
      await action();
    } finally {
      setSaving(false);
    }
  };

  const renderRow = (entry: EvaluatedMaintenanceItem) => (
    <TaskRow
      key={entry.item.id}
      entry={entry}
      customCategoryName={customCategoryNames.get(entry.item.custom_category_id ?? '')}
      today={day.date}
      busy={saving}
      onComplete={() => {
        if (entry.item.recurrence_mode === 'USAGE_BASED') setDetailItem(entry.item);
        else void run(() => quickComplete(entry.item, day.date));
      }}
      onSnooze={(days) => {
        if (!entry.isOdoDue) void run(() => quickSnooze(entry.item, days, snoozeBaseDate(entry.item.next_due_at, day.date)));
      }}
      onOpenDetail={() => setDetailItem(entry.item)}
    />
  );

  return (
    <section
      id={!bare && !upcoming ? 'today-actions' : undefined}
      aria-labelledby={headingId}
      className={cn('min-w-0 scroll-mt-20', !bare && !upcoming && 'rounded-3xl border border-border bg-card')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5 sm:px-5">
        <h2 id={headingId} className="flex items-center gap-2 text-base font-bold text-foreground">
          <ListChecks aria-hidden="true" className="size-4 text-text-muted" /> {upcoming ? 'Việc trong 7 ngày tới' : 'Việc định kỳ đến hạn'}
        </h2>
        <Link href="/app/maintenance" className="rounded text-xs font-medium text-text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Tất cả việc</Link>
      </div>

      {isLoading ? (
        <div className="space-y-2 p-4"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
      ) : isError ? (
        <div role="alert" className="p-4 text-sm text-text-secondary">
          Không tải được danh sách việc. <button type="button" onClick={() => refetch()} className="font-medium text-primary hover:underline">Thử lại</button>
        </div>
      ) : visibleCount === 0 ? (
        <p className="flex items-center gap-2 p-4 text-sm text-text-secondary">
          <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-success" /> {upcoming ? 'Chưa có việc đến hạn trong 7 ngày tới.' : 'Không còn việc quá hạn hoặc đến hạn hôm nay.'}
        </p>
      ) : (
        <div className="pb-2">
          {!upcoming && <Group label="Quá hạn" danger entries={groups.overdue} renderRow={renderRow} />}
          {!upcoming && <Group label="Đến hạn hôm nay" entries={groups.today} renderRow={renderRow} />}
          {(upcoming || bare) && <Group label={upcoming ? 'Sắp đến hạn hoặc đã hoãn' : '7 ngày tới'} entries={groups.soon} renderRow={renderRow} />}
        </div>
      )}

      {detailItem && (
        <CompleteMaintenanceModal
          key={detailItem.id}
          item={detailItem}
          isOpen
          initialDate={day.date}
          onClose={() => setDetailItem(null)}
          isSubmitting={completeMutation.isPending}
          onSubmit={async (payload) => {
            try {
              await completeMutation.mutateAsync({ item: detailItem, ...payload });
              toast.success(`Đã ghi nhận “${detailItem.title}”`);
              setDetailItem(null);
            } catch (error) {
              toast.error(error instanceof Error ? error.message : 'Không ghi nhận được việc này.');
            }
          }}
        />
      )}
    </section>
  );
}
