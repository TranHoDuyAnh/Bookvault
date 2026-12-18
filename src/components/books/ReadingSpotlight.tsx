'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useQuickActions } from '@/hooks/useQuickActions';
import { bookProgress } from '@/lib/library';
import { cn } from '@/lib/utils';
import { Button, buttonVariants } from '@/components/ui/Button';
import { BookCover } from './BookCover';
import { ReadingMeter } from '@/components/reading/ReadingMeter';
import type { MyLibraryItem } from '@/types/database';

const ACTION = 'min-h-11 w-fit rounded-xl border-transparent bg-[#70432e] font-semibold text-white hover:bg-[#553020] dark:bg-[#f3c991] dark:text-[#2d201a] dark:hover:bg-[#ffdfa9]';

export function ReadingSpotlight({
  reading, next, loading, empty, onAdd,
}: {
  reading: MyLibraryItem[];
  next?: MyLibraryItem;
  loading: boolean;
  empty: boolean;
  onAdd: () => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { addPages } = useQuickActions();
  const index = Math.max(0, reading.findIndex((item) => item.id === selected));
  const active = reading[index];
  const book = active ?? next;
  const progress = active ? bookProgress(active) : null;

  const log = async (pages: number) => {
    if (!active || saving) return;
    setSelected(active.id);
    setSaving(true);
    try {
      await addPages(active, pages);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="reading-spotlight-title" className="relative isolate min-w-0 overflow-hidden rounded-[1.75rem] border border-[#eadac4] bg-[#f8efe2] text-[#332319] dark:border-[#48382e] dark:bg-[#29211c] dark:text-[#fbeddc] md:grid md:min-h-[17.5rem] md:grid-cols-[1.4fr_1fr]">
      <div className="min-w-0 px-4 py-5 sm:px-6 sm:py-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-bold text-[#77533d] dark:text-[#e0b892]">
            <BookOpen aria-hidden="true" className="size-4" /> {active ? 'Đang đọc' : next ? (next.status === 'OWNED' ? 'Từ sách đang sở hữu' : 'Từ kệ muốn đọc') : 'Góc đọc của bạn'}
          </p>
          {reading.length > 1 && (
            <div role="group" aria-label="Chọn sách đang đọc" className="flex items-center gap-1 text-xs tabular-nums text-[#77533d] dark:text-[#e0b892]">
              <Button size="icon" variant="ghost" aria-label="Cuốn trước" disabled={saving} onClick={() => setSelected(reading[(index - 1 + reading.length) % reading.length].id)}><ChevronLeft aria-hidden="true" className="size-4" /></Button>
              <span>{index + 1}/{reading.length}</span>
              <Button size="icon" variant="ghost" aria-label="Cuốn tiếp theo" disabled={saving} onClick={() => setSelected(reading[(index + 1) % reading.length].id)}><ChevronRight aria-hidden="true" className="size-4" /></Button>
            </div>
          )}
        </div>
        <div className="flex items-start gap-3 sm:gap-4">
          {book && <BookCover src={book.cover_url} title={book.title} author={book.author} size="fill" className="w-[4.5rem] sm:w-[5.5rem] shadow-md" />}
          <div className="min-w-0 flex-1">
            <h2 id="reading-spotlight-title" className="break-words text-[clamp(1.5rem,4.1vw,2.5rem)] font-bold leading-[1.08] tracking-[-0.035em] [font-family:Georgia,serif]">
              {book?.title ?? (loading ? 'Đang mở tủ sách…' : 'Bạn muốn đọc gì tiếp?')}
            </h2>
            {book?.author && <p className="mt-1 text-sm text-[#795f50] dark:text-[#d8bda4]">{book.author}</p>}
            {progress && (
              <div className="mt-3 max-w-md space-y-1.5">
                <div className="flex flex-wrap justify-between gap-x-2 text-xs tabular-nums text-[#624836] dark:text-[#e6c6ac]">
                  <span>Trang {progress.page}{progress.total ? ` / ${progress.total}` : ''}</span>
                  {progress.remaining !== null && <span>Còn {progress.remaining} trang</span>}
                </div>
                {progress.percent !== null && <ReadingMeter percent={progress.percent} className="h-2" />}
              </div>
            )}
          </div>
        </div>
        {!loading && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {active && [10, 30].map((pages) => (
              <Button key={pages} onClick={() => log(pages)} disabled={saving} variant={pages === 10 ? 'default' : 'outline'} className={pages === 10 ? ACTION : 'min-h-11 rounded-xl'}>
                +{pages} trang
              </Button>
            ))}
            {book ? (
              <Link href={`/app/library/${book.id}`} className={cn(buttonVariants({ variant: active ? 'ghost' : 'default' }), active ? 'min-h-11 px-2.5' : ACTION)}>
                {active ? 'Chi tiết' : 'Mở sách'} <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            ) : empty ? (
              <Button className={ACTION} onClick={onAdd}><Plus aria-hidden="true" className="size-4" /> Thêm cuốn đầu tiên</Button>
            ) : (
              <a href="#book-shelf" className={cn(buttonVariants(), ACTION)}>Mở kệ sách <ArrowDown aria-hidden="true" className="size-4" /></a>
            )}
          </div>
        )}
      </div>
      <div aria-hidden="true" className="h-16 bg-[url('/library/reading-desk.webp')] bg-cover bg-[position:center_58%] sm:h-20 md:h-full md:bg-center" />
    </section>
  );
}
