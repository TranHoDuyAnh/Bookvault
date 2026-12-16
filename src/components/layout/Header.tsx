'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Search, Home } from 'lucide-react';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useUser } from '@/hooks/useUser';

interface HeaderProps {
  onOpenPalette: () => void;
}

export function Header({ onOpenPalette }: HeaderProps) {
  const { user, profile } = useUser();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        onOpenPalette();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenPalette]);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-sidebar pt-[env(safe-area-inset-top)] transition-colors">
      <div className="flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6">
      {/* Mobile Logo */}
      <Link href="/app/today" className="flex items-center gap-2 lg:hidden shrink-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Home className="h-4 w-4" />
        </div>
        <span className="text-sm font-semibold tracking-tight text-foreground hidden sm:inline">
          HomeBase
        </span>
      </Link>

      {/* Instant Bookstore Search Bar Trigger */}
      <div className="flex-1 min-w-0 max-w-md">
        <button
          type="button"
          onClick={onOpenPalette}
          className="group flex h-9 w-full min-w-0 items-center justify-between rounded-full border border-border bg-card px-3 sm:px-3.5 text-[13px] text-text-muted hover:border-primary/40 hover:text-foreground transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate sm:hidden">Tìm hoặc ra lệnh...</span>
            <span className="truncate hidden sm:inline">Tìm hoặc ra lệnh (+20 trang, xong cắt tóc…)</span>
          </div>
          <kbd className="hidden sm:inline-flex items-center rounded bg-secondary border border-border px-1.5 py-0.5 font-mono text-xs text-text-muted shrink-0">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <ThemeToggle />
        <NotificationBell />

        <Link
          href="/app/settings"
          title="Cài đặt tài khoản"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground font-semibold text-xs border border-border hover:bg-accent transition-colors"
        >
          {profile?.display_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || 'U'}
        </Link>
      </div>
      </div>
    </header>
  );
}
