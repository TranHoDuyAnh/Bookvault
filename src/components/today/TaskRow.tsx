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

const SWIPE_TRIGGER = 88;
const SWIPE_MAX = 132;

interface TaskRowProps {
  entry: EvaluatedMaintenanceItem;
  customCategoryName?: string;
  today: string;
  busy?: boolean;
  onComplete: () => void;
  onSnooze: (days: number) => void;
  onOpenDetail: () => void;
}

export function TaskRow({ entry, customCategoryName, today, busy = false, onComplete, onSnooze, onOpenDetail }: TaskRowProps) {
  const { item, urgency, daysUntilDue, isOdoDue } = entry;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLLIElement>(null);

  // Swipe: right = done, left = snooze 1 day. Buttons stay available for everything.
  const [dx, setDx] = useState(0);
  const drag = useRef<{ startX: number; startY: number; active: boolean; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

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

  const onPointerDown = (e: React.PointerEvent) => {
    if (busy || e.pointerType !== 'touch') return;
    drag.current = { startX: e.clientX, startY: e.clientY, active: false, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const moveX = e.clientX - d.startX;
    const moveY = e.clientY - d.startY;
    if (!d.active) {
      if (Math.abs(moveX) > 10 && Math.abs(moveX) > Math.abs(moveY) * 1.5) {
        d.active = true;
        d.moved = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } else {
        return;
      }
    }
    setDx(Math.max(isOdoDue ? 0 : -SWIPE_MAX, Math.min(SWIPE_MAX, moveX)));
  };

  const endDrag = (e: React.PointerEvent, cancelled = false) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
    }
    const final = dx;
    setDx(0);
    if (cancelled || !d.active) return;
    if (final >= SWIPE_TRIGGER) onComplete();
    else if (final <= -SWIPE_TRIGGER && !isOdoDue) onSnooze(1);
    if ((e.currentTarget as HTMLElement).hasPointerCapture?.(e.pointerId)) {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    }
  };

  const category = CATEGORY_MAP[item.category] ?? CATEGORY_MAP.OTHER;

  return (
    <li className="relative" ref={menuRef}>
      <div className="relative overflow-hidden">
      {/* Revealed under the row while swiping */}
      <div className="absolute inset-0 flex items-center justify-between px-5" aria-hidden="true">
        <span
          className={cn(
            'flex items-center gap-1.5 text-sm font-medium text-success transition-opacity',
            dx > 0 ? 'opacity-100' : 'opacity-0'
          )}
        >
          <Check className="h-5 w-5" /> Xong
        </span>
        <span
          className={cn(
            'flex items-center gap-1.5 text-sm font-medium text-warning transition-opacity',
            dx < 0 && !isOdoDue ? 'opacity-100' : 'opacity-0'
          )}
        >
          {item.next_due_at > today ? 'Hoãn sau hạn 1 ngày' : 'Hoãn 1 ngày'} <Clock className="h-5 w-5" />
        </span>
      </div>

      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endDrag(e)}
        onPointerCancel={(e) => endDrag(e, true)}
        style={{
          transform: `translateX(${dx}px)`,
          transition: dx === 0 ? 'transform 180ms ease-out' : 'none',
          touchAction: 'pan-y',
        }}
        className={cn(
          'relative flex items-center gap-2 bg-card px-3 py-1 min-h-14',
          dx > SWIPE_TRIGGER && 'bg-success-subtle',
            dx < -SWIPE_TRIGGER && !isOdoDue && 'bg-warning-subtle'
        )}
      >
        <button
          type="button"
          onClick={onComplete}
          disabled={busy}
          aria-label={`Đánh dấu đã làm: ${item.title}`}
          title={
            item.recurrence_mode === 'USAGE_BASED'
              ? 'Ghi nhận (nhập số km)'
              : 'Đánh dấu đã làm'
          }
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-muted active:bg-success-subtle active:text-success md:hover:bg-success-subtle md:hover:text-success transition-colors"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-input">
            <Check className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (busy || suppressClick.current) return;
            onOpenDetail();
          }}
          className="min-w-0 flex-1 py-2 text-left"
          title="Xem chi tiết và ghi nhận kèm chi phí"
        >
          <span className="block wrap-break-word text-sm font-medium text-foreground">{item.title}</span>
          <span className="block truncate text-xs text-text-muted">
            <span
              className={cn(
                'font-medium',
                urgency === 'OVERDUE' ? 'text-destructive' : 'text-warning'
              )}
            >
              {urgency === 'SNOOZED' && 'Đã hoãn · '}{formatDueCountdown(daysUntilDue, isOdoDue)}
            </span>
            {' · '}
            {customCategoryName ?? category.shortLabel} · {formatRecurrenceLabel(item)}
          </span>
        </button>

        {!isOdoDue && <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            disabled={busy}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={`Hoãn: ${item.title}`}
            className="flex h-11 w-11 items-center justify-center rounded-md text-text-muted active:bg-accent md:hover:bg-accent md:hover:text-foreground transition-colors"
          >
            <Clock className="h-4 w-4" />
          </button>
        </div>}
      </div>
      </div>
      {menuOpen && (
        <div
          role="menu"
          className="absolute right-3 top-12 z-20 w-44 rounded-lg border border-border bg-popover p-1 shadow-md"
        >
          {SNOOZE_OPTIONS.map((opt) => (
            <button
              key={opt.days}
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => {
                setMenuOpen(false);
                onSnooze(opt.days);
              }}
              className="flex min-h-11 w-full items-center rounded-md px-3 text-sm text-foreground active:bg-accent md:hover:bg-accent"
            >
                {item.next_due_at > today ? `Sau hạn ${opt.days} ngày` : opt.label}
            </button>
          ))}
        </div>
      )}

    </li>
  );
}
