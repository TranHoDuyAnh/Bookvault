'use client';

import { useRef } from 'react';
import { Check, Clock, Ellipsis, Gauge, History, MapPin, Pause, Pencil, Play, Trash2 } from 'lucide-react';
import { cn, formatVND } from '@/lib/utils';
import { CATEGORY_MAP, formatDueCountdown, formatRecurrenceLabel, type EvaluatedMaintenanceItem } from '@/lib/maintenance';
import { workDateLabel, workSection } from '@/lib/maintenanceWorkspace';
import { Button } from '@/components/ui/Button';
import { CategoryIcon } from './CategoryIcon';

export function MaintenanceCard({
  evaluated, onComplete, onRecordDetails, onSnooze, onEdit, onHistory, onToggleActive, onDelete, isBusy, customCategoryName,
}: {
  evaluated: EvaluatedMaintenanceItem;
  customCategoryName?: string;
  onComplete: () => void;
  onRecordDetails: () => void;
  onSnooze: () => void;
  onEdit: () => void;
  onHistory: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
  isBusy: boolean;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const { item, urgency, daysUntilDue, kmRemaining, isOdoDue, effectiveDueDate } = evaluated;
  const category = CATEGORY_MAP[item.category] ?? CATEGORY_MAP.OTHER;
  const section = workSection(evaluated);
  const deferred = !!item.snoozed_until && effectiveDueDate !== item.next_due_at;
  const important = section === 'attention';
  const odo = item.recurrence_mode === 'USAGE_BASED';

  const label = urgency === 'PAUSED' ? 'Tạm ngưng'
    : urgency === 'SNOOZED' ? 'Đã hoãn'
    : isOdoDue ? 'Đã tới mốc km'
    : important && daysUntilDue > 0 ? 'Gần mốc km'
    : formatDueCountdown(daysUntilDue);

  const run = (action: () => void) => {
    if (menu.current) menu.current.open = false;
    action();
  };

  return (
    <article className="grid min-w-0 gap-3 py-3.5 first:pt-1 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_13rem] md:items-start">
      <div className="flex min-w-0 items-start gap-2.5">
        <div className={cn('mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border', category.accentBg, category.accentText, category.accentBorder)}>
          <CategoryIcon category={item.category} className="size-4" />
        </div>
        <div className="min-w-0 space-y-1">
          <h3 className="wrap-break-word text-sm font-bold leading-snug text-foreground">{item.title}</h3>
          <p className="wrap-break-word text-xs leading-relaxed text-text-secondary">{customCategoryName ?? category.shortLabel} · {formatRecurrenceLabel(item)}{item.recurrence_mode === 'AFTER_COMPLETION' ? ' · tính từ ngày làm' : ''}</p>
          {(item.vehicle_name || item.provider_name || item.estimated_cost !== null || item.auto_renew) && (
            <p className="flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-text-muted">
              {item.vehicle_name && <span>{item.vehicle_name}</span>}
              {item.provider_name && <span className="inline-flex items-center gap-0.5"><MapPin aria-hidden="true" className="size-3" />{item.provider_name}</span>}
              {item.estimated_cost !== null && <span>{formatVND(item.estimated_cost)}</span>}
              {item.auto_renew && <span>Tự gia hạn</span>}
            </p>
          )}
          {item.notes && <p className="line-clamp-2 text-xs leading-relaxed text-text-muted">{item.notes}</p>}
        </div>
      </div>
      <div className="min-w-0 space-y-1 pl-[2.875rem] md:pl-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn('rounded-md px-2 py-1 text-xs font-semibold',
            urgency === 'OVERDUE' ? 'bg-destructive-subtle text-destructive'
              : important ? 'bg-warning-subtle text-warning'
              : section === 'snoozed' ? 'bg-info-subtle text-info'
              : 'bg-secondary text-text-secondary')}>
            {label}
          </span>
          <span className="text-xs text-text-muted">
            {isOdoDue && 'Hạn theo ngày '}
            <time dateTime={effectiveDueDate} className="font-bold tabular-nums text-foreground">{workDateLabel(effectiveDueDate)}</time>
          </span>
        </div>
        {deferred && <p className="text-xs text-text-muted">Hạn theo chu kỳ <time dateTime={item.next_due_at}>{workDateLabel(item.next_due_at)}</time></p>}
        {item.last_done_at && <p className="text-xs text-text-muted">Lần làm gần nhất <time dateTime={item.last_done_at}>{workDateLabel(item.last_done_at)}</time></p>}
        {kmRemaining !== null && (
          <p className={cn('inline-flex items-center gap-1 text-xs font-medium tabular-nums', isOdoDue ? 'text-destructive' : 'text-text-muted')}>
            <Gauge aria-hidden="true" className="size-3.5" /> {kmRemaining < 0 ? `Vượt ${Math.abs(kmRemaining).toLocaleString('vi-VN')} km` : `Còn ${kmRemaining.toLocaleString('vi-VN')} km`}
          </p>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-start gap-1.5 pl-[2.875rem] md:justify-end md:pl-0">
        {item.is_active ? (
          <>
            <Button type="button" size="sm" variant={important ? 'default' : 'outline'} disabled={isBusy} onClick={onComplete}
              aria-label={`${odo ? 'Ghi số km' : 'Đánh dấu xong'} · ${item.title}`}>
              {odo ? <Gauge aria-hidden="true" className="size-4" /> : <Check aria-hidden="true" className="size-4" />} {odo ? 'Ghi số km' : 'Xong'}
            </Button>
            {!isOdoDue && <Button type="button" size="sm" variant="outline" disabled={isBusy} onClick={onSnooze} aria-label={`Hoãn · ${item.title}`}><Clock aria-hidden="true" className="size-4" /> {section === 'snoozed' ? 'Đổi ngày' : 'Hoãn'}</Button>}
          </>
        ) : <Button type="button" size="sm" variant="outline" disabled={isBusy} onClick={onToggleActive}><Play aria-hidden="true" className="size-4" /> Theo dõi lại</Button>}
        <details ref={menu} className="relative">
          <summary aria-label={`Thao tác khác · ${item.title}`} className="grid size-11 cursor-pointer list-none place-items-center rounded-lg text-text-secondary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden md:h-8 md:w-9">
            <Ellipsis aria-hidden="true" className="size-5" />
          </summary>
          <div className="absolute right-0 top-full z-20 mt-1 w-37 rounded-xl border border-border bg-popover p-1 shadow-lg">
            {item.is_active && <Button variant="ghost" size="sm" className="w-full justify-start" disabled={isBusy} onClick={() => run(onRecordDetails)}><Check aria-hidden="true" className="size-4" /> Ghi chi tiết</Button>}
            <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => run(onEdit)}><Pencil aria-hidden="true" className="size-4" /> Chỉnh sửa</Button>
            <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => run(onHistory)}><History aria-hidden="true" className="size-4" /> Lịch sử</Button>
            {item.is_active && <Button variant="ghost" size="sm" className="w-full justify-start" disabled={isBusy} onClick={() => run(onToggleActive)}><Pause aria-hidden="true" className="size-4" /> Tạm ngưng</Button>}
            <Button variant="ghost" size="sm" className="w-full justify-start text-destructive" disabled={isBusy} onClick={() => run(onDelete)}><Trash2 aria-hidden="true" className="size-4" /> Xoá việc</Button>
          </div>
        </details>
      </div>
    </article>
  );
}
