'use client';

import { useState } from 'react';
import { BookOpen, LayoutGrid, List, Plus, Search, X } from 'lucide-react';
import { useLibrary } from '@/hooks/useLibrary';
import { useUser } from '@/hooks/useUser';
import { BookGrid } from '@/components/books/BookGrid';
import { BookList } from '@/components/books/BookList';
import { ReadingSpotlight } from '@/components/books/ReadingSpotlight';
import { AddBookModal } from '@/components/books/AddBookModal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { bookProgress, matchesBookSearch } from '@/lib/library';
import { cn, STATUS_CONFIG } from '@/lib/utils';
import type { BookStatus } from '@/types/database';

type SortOption = 'recently_added' | 'title' | 'author' | 'rating' | 'progress';
const SHELVES = ['ALL', 'READING', 'OWNED', 'WISHLIST', 'READ', 'DROPPED'] as const;
const PAGE_SIZE = 20;
const collator = new Intl.Collator('vi', { sensitivity: 'base' });

export default function LibraryPage() {
  const [search, setSearch] = useState('');
  const [shelf, setShelf] = useState<BookStatus | 'ALL'>('ALL');
  const [sort, setSort] = useState<SortOption>('recently_added');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const { loading: authLoading } = useUser();
  const { data: books = [], isLoading, isError, refetch } = useLibrary();
  const loading = authLoading || isLoading;
  const reading = books.filter((book) => book.status === 'READING').sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const next = books.find((book) => book.status === 'OWNED') ?? books.find((book) => book.status === 'WISHLIST');
  const matching = books.filter((book) => matchesBookSearch(book, search));
  const counts = matching.reduce<Record<BookStatus | 'ALL', number>>((result, book) => {
    result.ALL++;
    result[book.status]++;
    return result;
  }, { ALL: 0, READING: 0, OWNED: 0, READ: 0, WISHLIST: 0, DROPPED: 0 });

  const results = matching.filter((book) => shelf === 'ALL' || book.status === shelf);
  if (sort === 'title') results.sort((a, b) => collator.compare(a.title, b.title));
  if (sort === 'author') results.sort((a, b) => {
    if (a.author && b.author) return collator.compare(a.author, b.author);
    return Number(!a.author) - Number(!b.author);
  });
  if (sort === 'rating') results.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
  if (sort === 'progress') results.sort((a, b) => (bookProgress(b).percent ?? -1) - (bookProgress(a).percent ?? -1));

  const openAdd = () => setIsAddOpen(true);
  const reset = () => { setSearch(''); setShelf('ALL'); setVisible(PAGE_SIZE); };
  const list = results.slice(0, visible);

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-[clamp(1.65rem,4vw,2.35rem)] font-bold leading-tight tracking-[-0.04em]">Tủ sách</h1>
        <Button variant="outline" onClick={openAdd}><Plus aria-hidden="true" className="size-4" /> Thêm sách</Button>
      </header>

      <ReadingSpotlight reading={reading} next={next} empty={!isError && books.length === 0} loading={loading} onAdd={openAdd} />

      <section id="book-shelf" aria-labelledby="book-shelf-title" className="scroll-mt-20 space-y-4 rounded-3xl border border-border bg-card p-3.5 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="book-shelf-title" className="text-lg font-bold tracking-tight text-foreground">Kệ sách của bạn</h2>
          <div role="group" aria-label="Cách hiển thị" className="flex rounded-xl border border-border bg-secondary p-0.5">
            {([{ value: 'grid', label: 'Dạng lưới', Icon: LayoutGrid }, { value: 'list', label: 'Dạng danh sách', Icon: List }] as const).map(({ value, label, Icon }) => (
              <button key={value} type="button" title={label} aria-label={label} aria-pressed={viewMode === value} onClick={() => setViewMode(value)}
                className={cn('grid size-10 cursor-pointer place-items-center rounded-lg text-text-muted focus-visible:outline-2 focus-visible:outline-ring', viewMode === value && 'bg-card text-foreground shadow-xs')}>
                <Icon aria-hidden="true" className="size-4" />
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Lọc theo kệ sách" className="flex flex-wrap gap-1.5">
          {SHELVES.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={shelf === status}
              onClick={() => { setShelf(status); setVisible(PAGE_SIZE); }}
              className={cn(
                'min-h-10 cursor-pointer rounded-xl px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring sm:px-3',
                shelf === status ? 'bg-[#70432e] text-white dark:bg-[#f1c89a] dark:text-[#30231b]' : 'bg-secondary text-text-secondary hover:bg-accent hover:text-foreground',
              )}
            >
              {status === 'ALL' ? 'Tất cả' : STATUS_CONFIG[status].label}
              {!loading && !isError && <span className="ml-1.5 tabular-nums opacity-80">{counts[status]}</span>}
            </button>
          ))}
        </div>
        <div className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <div className="relative">
            <Input
              aria-label="Tìm trong tủ sách"
              placeholder="Tìm tên sách, tác giả hoặc ISBN…"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setVisible(PAGE_SIZE); }}
              leftIcon={<Search aria-hidden="true" className="size-4" />}
              className="rounded-lg pr-10"
            />
            {search && <button type="button" aria-label="Xoá tìm kiếm" onClick={() => { setSearch(''); setVisible(PAGE_SIZE); }} className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center rounded-lg text-text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><X aria-hidden="true" className="size-4" /></button>}
          </div>
          <Select aria-label="Sắp xếp sách" value={sort} onChange={(event) => { setSort(event.target.value as SortOption); setVisible(PAGE_SIZE); }}>
            <option value="recently_added">Mới thêm</option>
            <option value="title">Tên sách A–Z</option>
            <option value="author">Tác giả A–Z</option>
            <option value="rating">Điểm cao nhất</option>
            <option value="progress">Tiến độ cao nhất</option>
          </Select>
        </div>
        {!loading && !isError && <p className="sr-only" aria-live="polite">{results.length} cuốn khớp bộ lọc</p>}
        {isError ? (
          <ErrorState title="Không tải được tủ sách" onRetry={() => refetch()} />
        ) : !loading && !results.length ? (
          <EmptyState
            icon={<BookOpen aria-hidden="true" className="size-6" />}
            title={books.length ? 'Không có sách khớp bộ lọc' : 'Tủ sách đang trống'}
            description={books.length ? 'Thử đổi kệ sách hoặc từ khoá.' : 'Thêm cuốn bạn đang đọc, đã sở hữu hoặc muốn đọc.'}
            actionLabel={books.length ? 'Xoá bộ lọc' : 'Thêm sách'}
            onAction={books.length ? reset : openAdd}
          />
        ) : viewMode === 'grid' ? (
          <BookGrid books={list} isLoading={loading} />
        ) : (
          <BookList books={list} isLoading={loading} />
        )}
        {!loading && !isError && visible < results.length && <Button variant="outline" className="mx-auto flex" onClick={() => setVisible(visible + PAGE_SIZE)}>Xem thêm sách</Button>}
      </section>
      <AddBookModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
    </div>
  );
}
