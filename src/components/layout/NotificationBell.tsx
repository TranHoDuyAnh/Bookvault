'use client';

import React, { useState, useRef, useEffect, useId } from 'react';
import Link from 'next/link';
import {
  Bell,
  AlertTriangle,
  Clock,
  Sparkles,
  CheckCircle2,
  X,
  ChevronRight,
} from 'lucide-react';
import { useGlobalNotifications } from '@/hooks/useNotifications';

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { data: notifications = [], isLoading } = useGlobalNotifications();

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: PointerEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        setIsOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const urgentCount = notifications.filter((n) => n.severity === 'urgent').length;
  const totalCount = notifications.length;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative flex size-11 lg:size-9 items-center justify-center rounded-xl border border-border bg-background text-text-secondary hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
        aria-label="Thông báo & Nhắc lịch"
        title="Thông báo & Nhắc lịch đến hạn"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
      >
        <Bell className="size-[18px]" aria-hidden="true" />

        {totalCount > 0 && (
          <span aria-hidden="true"
            className={`absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
              urgentCount > 0
                ? 'bg-destructive text-destructive-foreground'
                : 'bg-primary text-primary-foreground'
            }`}
          >
            {totalCount > 9 ? '9+' : totalCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div id={panelId} className="absolute right-0 z-50 mt-2 flex max-h-[min(40rem,calc(100dvh_-_8rem_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom)))] w-[min(24rem,calc(100vw_-_2rem_-_env(safe-area-inset-left)_-_env(safe-area-inset-right)))] flex-col gap-2 rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-lg sm:p-4">
          <div className="flex shrink-0 items-center justify-between border-b border-border pb-2.5">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-text-secondary" />
              <h3 className="font-semibold text-sm text-foreground">
                Nhắc lịch & Đến hạn ({totalCount})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => { setIsOpen(false); trigger.current?.focus(); }}
              className="grid size-11 place-items-center rounded-xl text-text-muted hover:bg-accent hover:text-foreground"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 space-y-2 overflow-y-auto overscroll-contain pr-0.5">
            {isLoading ? (
              <div className="py-6 text-center text-xs text-text-muted">
                Đang kiểm tra lịch nhắc...
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center space-y-1.5">
                <CheckCircle2 className="h-7 w-7 text-success mx-auto" />
                <p className="text-xs font-medium text-foreground">
                  Không có lịch nhắc nào cần xử lý
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isUrgent = item.severity === 'urgent';
                const isWarning = item.severity === 'warning';

                return (
                  <Link
                    key={item.id}
                    href={item.linkHref}
                    onClick={() => setIsOpen(false)}
                    className="block p-3 rounded-lg border border-border bg-card hover:bg-accent/60 transition-colors"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 shrink-0">
                        {isUrgent ? (
                          <AlertTriangle className="h-4 w-4 text-destructive" />
                        ) : isWarning ? (
                          <Clock className="h-4 w-4 text-warning" />
                        ) : (
                          <Sparkles className="h-4 w-4 text-info" />
                        )}
                      </div>

                      <div className="flex-1 space-y-0.5 min-w-0">
                        <p className="text-sm font-semibold text-foreground wrap-break-word">
                          {item.title}
                        </p>
                        <p className="text-xs text-text-muted leading-snug">
                          {item.description}
                        </p>
                      </div>

                      <ChevronRight className="h-4 w-4 text-text-muted shrink-0 self-center" />
                    </div>
                  </Link>
                );
              })
            )}
          </div>
          <Link href="/app/settings#push" onClick={() => setIsOpen(false)}
            className="inline-flex min-h-11 shrink-0 items-center self-start rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline">Cài đặt thông báo</Link>
        </div>
      )}
    </div>
  );
}
