'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLibrary } from '@/hooks/useLibrary';
import { useQuickActions } from '@/hooks/useQuickActions';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils';
import type { MyLibraryItem } from '@/types/database';

function ReadingRow({ book }: { book: MyLibraryItem }) {
  const { addPages } = useQuickActions();
  const [custom, setCustom] = useState('');
  const total = book.total_pages ?? book.page_count ?? null;
  const pct = total ? Math.min(100, Math.round((book.current_page / total) * 100)) : 0;

  const submitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(custom, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    void addPages(book, n);
    setCustom('');
  };

  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <Link
          href={`/app/library/${book.id}`}
          className="min-w-0 truncate text-sm font-medium text-foreground hover:underline"
        >
          {book.title}
        </Link>
        <span className="shrink-0 text-xs text-text-muted tabular-nums">
          {book.current_page}
          {total ? `/${total}` : ''} trang{total ? ` · ${pct}%` : ''}
        </span>
      </div>
      {total ? (
        <div
          className="h-1.5 overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Tiến độ ${book.title}`}
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {[10, 30].map((n) => (
          <Button key={n} variant="outline" size="sm" onClick={() => addPages(book, n)}>
            +{n}
          </Button>
        ))}
        <form onSubmit={submitCustom} className="flex items-center gap-1.5">
          <label htmlFor={`pages-${book.id}`} className="sr-only">
            Số trang vừa đọc
          </label>
          <input
            id={`pages-${book.id}`}
            inputMode="numeric"
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))}
            placeholder="Số trang"
            className="h-11 md:h-8 w-24 rounded-md border border-input bg-card px-2 text-base md:text-[13px] text-foreground placeholder:text-text-muted"
          />
          <Button type="submit" variant="ghost" size="sm" disabled={!custom}>
            Ghi
          </Button>
        </form>
      </div>
    </li>
  );
}

export function TodayReading({ bare = false }: { bare?: boolean }) {
  const { data: books = [], isLoading } = useLibrary({ status: 'READING' });
  const reading = useMemo(
    () => [...books].sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    [books]
  );

  if (!isLoading && reading.length === 0) return null;

  return (
    <section
      aria-labelledby="today-reading-title"
      className={cn(!bare && 'rounded-xl border border-border bg-card p-4')}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 id="today-reading-title" className="text-base font-semibold text-foreground">
          Đang đọc
        </h2>
        <Link href="/app/library" className="text-xs font-medium text-text-muted hover:text-foreground">
          Tủ sách
        </Link>
      </div>
      {isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : (
        <ul className="divide-y divide-border">
          {reading.map((book) => (
            <ReadingRow key={book.id} book={book} />
          ))}
        </ul>
      )}
    </section>
  );
}
