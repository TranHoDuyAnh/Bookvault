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
      <Sidebar onOpenPalette={openPalette} />

      <div className="flex flex-1 flex-col overflow-x-clip min-w-0 pb-24 lg:pb-8">
        <Header onOpenPalette={openPalette} />

        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6 max-w-5xl w-full mx-auto">
          {children}
        </main>
      </div>

      <MobileNav onOpenQuickAdd={openQuickAdd} />

      <PullToRefreshIndicator />

      <QuickAddSheet
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onAddBook={openAdd}
        onOpenSearch={openPalette}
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
