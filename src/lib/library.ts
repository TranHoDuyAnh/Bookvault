import { fold } from './search.ts';
import type { MyLibraryItem } from '../types/database.ts';

const READING_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function readingDate(date = new Date()) {
  return READING_DATE.format(date);
}

export function bookProgress(book: Pick<MyLibraryItem, 'total_pages' | 'page_count' | 'current_page'>) {
  const total = book.total_pages || book.page_count || null;
  const page = Math.max(0, book.current_page || 0);
  const percent = total ? Math.min(100, Math.round((page / total) * 100)) : null;
  return { total, page, percent, remaining: total ? Math.max(0, total - page) : null };
}

export function matchesBookSearch(book: MyLibraryItem, query: string) {
  const search = fold(query);
  if (!search) return true;
  const isbn = search.replace(/[\s-]/g, '');
  if (/^[0-9]+x?$/.test(isbn)) {
    const matchesIsbn = [book.isbn_10, book.isbn_13].some((value) =>
      value?.replace(/[\s-]/g, '').toLowerCase().includes(isbn)
    );
    if (matchesIsbn) return true;
  }
  const text = fold([book.title, book.subtitle, book.author, book.isbn_10, book.isbn_13].filter(Boolean).join(' '));
  return search.split(/\s+/).every((token) => text.includes(token));
}
