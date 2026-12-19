'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Home, Plus, Search } from 'lucide-react';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Button } from '@/components/ui/Button';
import { HOME_HREF } from '@/config/nav';

export function Header({ onOpenPalette, onOpenQuickAdd }: {
  onOpenPalette: () => void;
  onOpenQuickAdd: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        onOpenPalette();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenPalette]);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card pt-[env(safe-area-inset-top)]">
      <div className="app-gutter mx-auto flex min-h-14 max-w-[76rem] items-center justify-between gap-3 lg:min-h-[4.25rem]">
        <Link href={HOME_HREF} aria-label="HomeBase · Hôm nay" className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl lg:hidden">
          <span className="grid size-8 place-items-center rounded-[10px] bg-primary text-primary-foreground"><Home className="size-4" aria-hidden="true" /></span>
          <span className="text-sm font-bold tracking-tight">HomeBase</span>
        </Link>
        <button type="button" onClick={onOpenPalette} aria-label="Tìm kiếm và lệnh nhanh" aria-keyshortcuts="Meta+K Control+K"
          className="ml-auto flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-2.5 text-sm text-text-secondary hover:bg-accent hover:text-foreground sm:min-w-0 sm:px-3 lg:ml-0 lg:min-h-10 lg:w-full lg:max-w-sm lg:justify-start">
          <Search className="size-[18px] shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Tìm kiếm và lệnh nhanh</span>
          <kbd aria-hidden="true" className="ml-auto hidden rounded-md border border-border bg-card px-1.5 py-0.5 text-xs text-text-muted lg:inline">⌘ K</kbd>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          <Button size="sm" className="hidden lg:inline-flex" onClick={onOpenQuickAdd}><Plus className="size-4" aria-hidden="true" /> Thêm nhanh</Button>
          <ThemeToggle className="hidden lg:inline-flex" />
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
