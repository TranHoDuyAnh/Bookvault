'use client';

import { useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { useLibrary } from '@/hooks/useLibrary';
import { useQuickActions } from '@/hooks/useQuickActions';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { BookCover } from '@/components/books/BookCover';
import { ReadingMeter } from '@/components/reading/ReadingMeter';
import { bookProgress } from '@/lib/library';
import type { MyLibraryItem } from '@/types/database';

function ReadingRow({ book }: { book: MyLibraryItem }) {
  const { addPages } = useQuickActions();
  const [custom, setCustom] = useState('');
  const [saving, setSaving] = useState(false);
  const { page, total, percent } = bookProgress(book);

  const log = async (pages: number) => {
    if (saving || !Number.isSafeInteger(pages) || pages <= 0) return;
    setSaving(true);
    try {
      return await addPages(book, pages);
    } finally {
      setSaving(false);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!custom || saving) return;
    void log(Number(custom)).then((saved) => { if (saved) setCustom(''); });
  };

  return (
    <li className="space-y-2.5 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <div aria-hidden="true" className="shrink-0">
          {book.cover_url ? (
            <BookCover src={book.cover_url} title={book.title} author={book.author} size="fill" className="w-11" />
          ) : (
            <div className="grid h-[4.125rem] w-11 place-items-center rounded-md bg-[#f6eddf] text-[#70432e] dark:bg-[#30231d] dark:text-[#efc18e]"><BookOpen className="size-5" /></div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <Link href={`/app/library/${book.id}`} className="block wrap-break-word text-sm font-semibold text-foreground hover:underline">{book.title}</Link>
          <p className="text-xs tabular-nums text-text-muted">Trang {page}{total ? ` / ${total}` : ''}</p>
          {percent !== null && <ReadingMeter percent={percent} className="h-1.5" />}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {[10, 30].map((pages) => (
          <Button key={pages} variant="outline" size="sm" disabled={saving} onClick={() => log(pages)} aria-label={`+${pages} trang · ${book.title}`}>+{pages} trang</Button>
        ))}
        <form onSubmit={submit} className="flex items-center gap-1.5">
          <input aria-label={`Số trang vừa đọc · ${book.title}`} inputMode="numeric" value={custom}
            onChange={(event) => setCustom(event.target.value.replace(/\D/g, ''))}
            placeholder="Số trang"
            className="h-11 w-[5.1rem] rounded-lg border border-input bg-card px-2 text-base text-foreground placeholder:text-text-muted md:h-8 md:text-sm" />
          <Button type="submit" variant="ghost" size="sm" disabled={!custom || saving}>Ghi</Button>
        </form>
      </div>
    </li>
  );
}

export function TodayReading({ bare = false }: { bare?: boolean }) {
  const { data: books = [], isLoading, isError, refetch } = useLibrary({ status: 'READING' });
  const headingId = useId();
  const [expanded, setExpanded] = useState(bare);
  const reading = [...books].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  if (!bare && !isLoading && !isError && reading.length === 0) return null;

  return (
    <section id={bare ? undefined : 'today-reading'} aria-labelledby={headingId} className="min-w-0 scroll-mt-20">
      <div className="flex items-center justify-between gap-2">
        <h3 id={headingId} className="flex items-center gap-2 text-sm font-bold text-foreground"><BookOpen aria-hidden="true" className="size-4 text-text-muted" /> Đọc tiếp</h3>
        <Link href="/app/library" className="shrink-0 text-xs font-medium text-text-muted hover:text-foreground">Tủ sách</Link>
      </div>
      {isLoading ? <Skeleton className="mt-2 h-16 w-full" /> : isError ? (
        <p role="alert" className="mt-2 text-xs text-text-muted">Không tải được sách. <button type="button" onClick={() => refetch()} className="text-primary hover:underline">Thử lại</button></p>
      ) : reading.length === 0 ? <p className="mt-2 text-sm text-text-muted">Chưa có sách đang đọc.</p> : (
        <ul className="divide-y divide-border">
          {(expanded ? reading : reading.slice(0, 1)).map((book) => <ReadingRow key={book.id} book={book} />)}
        </ul>
      )}
      {!bare && reading.length > 1 && (
        <Button type="button" size="sm" variant="ghost" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Thu gọn' : `Xem ${reading.length - 1} cuốn đang đọc khác`}</Button>
      )}
    </section>
  );
}
