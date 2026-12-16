'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Clock } from 'lucide-react';
import { CATEGORY_MAP, formatDueCountdown, formatRecurrenceLabel } from '@/lib/maintenance';
import type { EvaluatedMaintenanceItem } from '@/lib/maintenance';
import { cn } from '@/lib/utils';

const SNOOZE_OPTIONS = [
  { days: 1, label: 'Ngày mai' },
  { days: 3, label: '3 ngày nữa' },
  { days: 7, label: 'Tuần sau' },
];

interface TaskRowProps {
  entry: EvaluatedMaintenanceItem;
  onComplete: () => void;
  onSnooze: (days: number) => void;
  onOpenDetail: () => void;
}

export function TaskRow({ entry, onComplete, onSnooze, onOpenDetail }: TaskRowProps) {
  const { item, urgency, daysUntilDue, isOdoDue } = entry;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const category = CATEGORY_MAP[item.category];

  return (
    <li className="flex items-center gap-3 px-3 py-2 min-h-12">
      <button
        type="button"
        onClick={onComplete}
        aria-label={`Đánh dấu đã làm: ${item.title}`}
        title={
          item.recurrence_mode === 'USAGE_BASED'
            ? 'Ghi nhận (nhập số km)'
            : 'Đánh dấu đã làm'
        }
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-input text-transparent hover:border-success hover:bg-success-subtle hover:text-success transition-colors"
      >
        <Check className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onOpenDetail}
        className="min-w-0 flex-1 text-left"
        title="Xem chi tiết và ghi nhận kèm chi phí"
      >
        <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
        <span className="block truncate text-xs text-text-muted">
          <span
            className={cn(
              'font-medium',
              urgency === 'OVERDUE' ? 'text-destructive' : 'text-warning'
            )}
          >
            {formatDueCountdown(daysUntilDue, isOdoDue)}
          </span>
          {' · '}
          {category.shortLabel} · {formatRecurrenceLabel(item)}
        </span>
      </button>

      <div className="relative shrink-0" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`Hoãn: ${item.title}`}
          className="flex h-8 w-8 items-center justify-center rounded-md text-text-muted hover:bg-accent hover:text-foreground transition-colors"
        >
          <Clock className="h-4 w-4" />
        </button>
        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 top-9 z-20 w-36 rounded-lg border border-border bg-popover p-1 shadow-md"
          >
            {SNOOZE_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onSnooze(opt.days);
                }}
                className="flex w-full items-center rounded-md px-2.5 py-1.5 text-[13px] text-foreground hover:bg-accent"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}
