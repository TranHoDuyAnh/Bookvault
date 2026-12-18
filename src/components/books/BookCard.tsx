import Link from 'next/link';
import { Star } from 'lucide-react';
import type { MyLibraryItem } from '@/types/database';
import { bookProgress } from '@/lib/library';
import { BookCover } from './BookCover';
import { BookStatusBadge } from './BookStatusBadge';

export function BookCard({ book }: { book: MyLibraryItem }) {
  const { page, total, percent } = bookProgress(book);
  return (
    <Link href={`/app/library/${book.id}`} className="group block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
      <div className="flex aspect-[4/4.6] items-center justify-center overflow-hidden rounded-xl bg-[#f4eee5] px-3 py-3 sm:px-4 dark:bg-[#2c2520]">
        <BookCover src={book.cover_url} title={book.title} author={book.author} size="fill" className="h-full max-w-full shadow-md motion-safe:group-hover:scale-[1.035]" />
      </div>
      <div className="mt-2 min-w-0 space-y-1">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-foreground">{book.title}</h3>
        {book.author && <p className="truncate text-xs text-text-muted">{book.author}</p>}
        <div className="flex flex-wrap items-center gap-1.5">
          <BookStatusBadge status={book.status} className="max-w-full border-none px-1.5 text-[10px] tracking-normal" />
          {book.rating !== null && book.rating > 0 && (
            <span className="flex items-center gap-1 text-xs tabular-nums text-text-secondary">
              <Star aria-label="Sao" className="size-3 fill-warning text-warning" /> {book.rating}
            </span>
          )}
        </div>
        {book.status === 'READING' && (
          <div className="space-y-1 text-xs tabular-nums text-text-muted">
            <p>Trang {page}{total ? ` / ${total}` : ''}</p>
            {percent !== null && <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-[#99664a] dark:bg-[#e7b98e]" style={{ width: `${percent}%` }} /></div>}
          </div>
        )}
      </div>
    </Link>
  );
}
