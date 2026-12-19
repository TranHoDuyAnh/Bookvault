'use client';

import React, { useCallback, useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { MobileNav } from './MobileNav';
import { CommandPalette } from './CommandPalette';
import { QuickAddSheet } from './QuickAddSheet';
import { PullToRefreshIndicator } from './PullToRefreshIndicator';
import { BookSearchModal } from '@/components/books/BookSearchModal';
import { AddBookModal } from '@/components/books/AddBookModal';
import { useAppBadge } from '@/hooks/useAppBadge';
import type { Book } from '@/types/database';

export function AppLayout({ children }: { children: React.ReactNode }) {
  useAppBadge();
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addPrefill, setAddPrefill] = useState<Partial<Book> | undefined>(undefined);

  const openPalette = useCallback(() => setIsPaletteOpen(true), []);
  const closePalette = useCallback(() => setIsPaletteOpen(false), []);
  const openQuickAdd = useCallback(() => setIsQuickAddOpen(true), []);
  const openAdd = useCallback(() => {
    setAddPrefill(undefined);
    setIsAddOpen(true);
  }, []);
  const openLookup = useCallback(() => setIsSearchOpen(true), []);

  const handleOpenAddWithPrefill = (prefill?: Partial<Book>) => {
    setAddPrefill(prefill);
    setIsAddOpen(true);
  };

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <a href="#app-main" className="sr-only rounded-lg bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50">Đến nội dung</a>
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenPalette={openPalette} onOpenQuickAdd={openQuickAdd} />

        <main id="app-main" tabIndex={-1} className="app-content app-gutter mx-auto w-full min-w-0 max-w-[76rem] flex-1 focus:outline-none">
          {children}
        </main>
      </div>

      <MobileNav onOpenQuickAdd={openQuickAdd} />

      <PullToRefreshIndicator />

      <QuickAddSheet
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onAddBook={openAdd}
      />

      <CommandPalette
        isOpen={isPaletteOpen}
        onClose={closePalette}
        onAddBook={openAdd}
        onLookupBook={openLookup}
      />

      {/* Bookstore lookup: reached from the command palette */}
      <BookSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onOpenAddModal={handleOpenAddWithPrefill}
      />

      <AddBookModal
        isOpen={isAddOpen}
        onClose={() => {
          setIsAddOpen(false);
          setAddPrefill(undefined);
        }}
        initialData={addPrefill}
      />
    </div>
  );
}
