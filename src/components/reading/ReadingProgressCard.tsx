'use client';

import { useState, type FormEvent } from 'react';
import { BookOpen, Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useLogReadingProgress } from '@/hooks/useLibrary';
import { bookProgress } from '@/lib/library';
import { ReadingMeter } from './ReadingMeter';
import type { MyLibraryItem } from '@/types/database';

export function ReadingProgressCard({ book }: { book: MyLibraryItem }) {
  const [draft, setDraft] = useState<string | null>(null);
  const logProgress = useLogReadingProgress();
  const { total, page, percent, remaining } = bookProgress(book);
  const value = draft ?? String(page);

  const save = async (newPage: number, markFinished = false) => {
    if (logProgress.isPending || !Number.isSafeInteger(newPage) || newPage < 0) return;
    try {
      await logProgress.mutateAsync({
        userBookId: book.id,
        currentPage: newPage,
        totalPages: total,
        currentStatus: book.status,
        expectedUpdatedAt: book.updated_at,
        markFinished,
      });
      setDraft(null);
      toast.success(markFinished || (total !== null && newPage >= total) ? 'Đã đánh dấu đọc xong.' : 'Đã cập nhật tiến độ đọc.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được tiến độ.');
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (value !== '') void save(Number(value));
  };

  return (
    <section aria-labelledby="book-progress-title" className="space-y-4 rounded-3xl border border-[#eadac4] bg-[#f8efe2] p-4 dark:border-[#48382e] dark:bg-[#29211c] sm:p-5">
      <h2 id="book-progress-title" className="flex items-center gap-2 text-base font-bold text-foreground">
        <BookOpen aria-hidden="true" className="size-4 text-text-muted" /> Tiến độ đọc
      </h2>
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-1.5 text-sm tabular-nums text-text-secondary">
          <p><span className="text-2xl font-bold text-foreground">{page}</span>{total ? ` / ${total} trang` : ' trang đã đọc'}</p>
          {percent !== null && <p>{percent}% · Còn {remaining} trang</p>}
        </div>
        {percent !== null && <ReadingMeter percent={percent} />}
      </div>
      <form onSubmit={submit} className="flex flex-wrap items-end justify-between gap-2.5">
        <div className="flex items-end gap-2">
          <Input
            label="Trang đang đọc"
            inputMode="numeric"
            type="number"
            min={0}
            max={total ?? undefined}
            step={1}
            value={value}
            onChange={(event) => setDraft(event.target.value)}
            className="w-27 tabular-nums"
          />
          <Button type="submit" disabled={logProgress.isPending || value === '' || Number(value) === page}>Lưu trang</Button>
        </div>
        {book.status !== 'READ' && (
          <Button type="button" variant="outline" disabled={logProgress.isPending} onClick={() => save(total ?? page, true)}>
            <Check aria-hidden="true" className="size-4" /> Đã đọc xong
          </Button>
        )}
      </form>
    </section>
  );
}
