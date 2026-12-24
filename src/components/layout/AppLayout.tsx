'use client';

import React, { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { MobileNav } from './MobileNav';
import { PullToRefreshIndicator } from './PullToRefreshIndicator';
import { useAppBadge } from '@/hooks/useAppBadge';
import type { Book } from '@/types/database';

const CommandPalette = dynamic(() => import('./CommandPalette').then((module) => module.CommandPalette));
const QuickAddSheet = dynamic(() => import('./QuickAddSheet').then((module) => module.QuickAddSheet));
const BookSearchModal = dynamic(() => import('@/components/books/BookSearchModal').then((module) => module.BookSearchModal));
const AddBookModal = dynamic(() => import('@/components/books/AddBookModal').then((module) => module.AddBookModal));

export function AppLayout({ children }: { children: React.ReactNode }) {
  useAppBadge();
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [searchState, setSearchState] = useState<'unloaded' | 'open' | 'closed'>('unloaded');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addPrefill, setAddPrefill] = useState<Partial<Book> | undefined>(undefined);

  const openPalette = useCallback(() => setIsPaletteOpen(true), []);
  const closePalette = useCallback(() => setIsPaletteOpen(false), []);
  const openQuickAdd = useCallback(() => setIsQuickAddOpen(true), []);
  const openAdd = useCallback(() => {
    setAddPrefill(undefined);
    setIsAddOpen(true);
  }, []);
  const openLookup = useCallback(() => setSearchState('open'), []);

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

      {isQuickAddOpen && <QuickAddSheet isOpen onClose={() => setIsQuickAddOpen(false)} onAddBook={openAdd} />}
      {isPaletteOpen && <CommandPalette isOpen onClose={closePalette} onAddBook={openAdd} onLookupBook={openLookup} />}
      {searchState !== 'unloaded' && (
        <BookSearchModal isOpen={searchState === 'open'} onClose={() => setSearchState('closed')} onOpenAddModal={handleOpenAddWithPrefill} />
      )}
      {isAddOpen && (
        <AddBookModal isOpen initialData={addPrefill} onClose={() => {
          setIsAddOpen(false);
          setAddPrefill(undefined);
        }} />
      )}
    </div>
  );
}
