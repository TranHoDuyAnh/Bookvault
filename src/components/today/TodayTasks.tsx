'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { PartyPopper } from 'lucide-react';
import { useMaintenanceItems, useCompleteMaintenanceItem } from '@/hooks/useMaintenance';
import { useQuickActions } from '@/hooks/useQuickActions';
import { groupMaintenanceForToday } from '@/lib/today';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/Skeleton';
import { CompleteMaintenanceModal } from '@/components/maintenance/CompleteMaintenanceModal';
import { TaskRow } from './TaskRow';
import type { EvaluatedMaintenanceItem } from '@/lib/maintenance';
import type { MaintenanceItem } from '@/types/database';

function Group({
  label,
  tone,
  entries,
  onAct,
}: {
  label: string;
  tone?: 'danger';
  entries: EvaluatedMaintenanceItem[];
  onAct: {
    complete: (item: MaintenanceItem) => void;
    snooze: (item: MaintenanceItem, days: number) => void;
    detail: (item: MaintenanceItem) => void;
  };
}) {
  if (entries.length === 0) return null;
  return (
    <div>
      <h3
        className={
          tone === 'danger'
            ? 'px-3 pt-3 pb-1 text-xs font-semibold text-destructive'
            : 'px-3 pt-3 pb-1 text-xs font-semibold text-text-muted'
        }
      >
        {label} ({entries.length})
      </h3>
      <ul className="divide-y divide-border">
        {entries.map((entry) => (
          <TaskRow
            key={entry.item.id}
            entry={entry}
            onComplete={() => onAct.complete(entry.item)}
            onSnooze={(days) => onAct.snooze(entry.item, days)}
            onOpenDetail={() => onAct.detail(entry.item)}
          />
        ))}
      </ul>
    </div>
  );
}

export function TodayTasks({ bare = false }: { bare?: boolean }) {
  const { data: items = [], isLoading, isError, refetch } = useMaintenanceItems();
  const { quickComplete, quickSnooze } = useQuickActions();
  const completeMutation = useCompleteMaintenanceItem();
  const [detailItem, setDetailItem] = useState<MaintenanceItem | null>(null);

  const groups = useMemo(() => groupMaintenanceForToday(items), [items]);
  const total = groups.overdue.length + groups.today.length + groups.soon.length;

  const handleComplete = (item: MaintenanceItem) => {
    // Odometer-based items need the km reading, so open the form instead.
    if (item.recurrence_mode === 'USAGE_BASED') {
      setDetailItem(item);
      return;
    }
    void quickComplete(item);
  };

  const onAct = {
    complete: handleComplete,
    snooze: (item: MaintenanceItem, days: number) => void quickSnooze(item, days),
    detail: (item: MaintenanceItem) => setDetailItem(item),
  };

  return (
    <section
      aria-labelledby="today-tasks-title"
      className={cn(!bare && 'rounded-xl border border-border bg-card')}
    >
      <div className="flex items-center justify-between px-4 pt-4">
        <h2 id="today-tasks-title" className="text-base font-semibold text-foreground">
          Cần làm
        </h2>
        <Link
          href="/app/maintenance"
          className="text-xs font-medium text-text-muted hover:text-foreground"
        >
          Tất cả việc
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-2 p-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : isError ? (
        <div className="p-4 text-sm text-text-secondary">
          Không tải được danh sách việc.{' '}
          <button type="button" onClick={() => refetch()} className="font-medium text-primary hover:underline">
            Thử lại
          </button>
        </div>
      ) : total === 0 ? (
        <div className="flex items-center gap-3 p-4 text-sm text-text-secondary">
          <PartyPopper className="h-5 w-5 text-success" aria-hidden="true" />
          Không có việc nào đến hạn. Bạn đã xong hết.
        </div>
      ) : (
        <div className="pb-2">
          <Group label="Quá hạn" tone="danger" entries={groups.overdue} onAct={onAct} />
          <Group label="Hôm nay" entries={groups.today} onAct={onAct} />
          <Group label="7 ngày tới" entries={groups.soon} onAct={onAct} />
        </div>
      )}

      <CompleteMaintenanceModal
        key={detailItem?.id ?? 'closed'}
        item={detailItem}
        isOpen={!!detailItem}
        onClose={() => setDetailItem(null)}
        isSubmitting={completeMutation.isPending}
        onSubmit={async (payload) => {
          if (!detailItem) return;
          try {
            await completeMutation.mutateAsync({ item: detailItem, ...payload });
            toast.success(`Đã ghi nhận "${detailItem.title}"`);
            setDetailItem(null);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
          }
        }}
      />
    </section>
  );
}
