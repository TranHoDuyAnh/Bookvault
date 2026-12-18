'use client';

import { useState, type ReactNode } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, Image as ImageIcon, Pencil, Star, Trash2 } from 'lucide-react';
import { useBookDetail, useDeleteUserBook, useUpdateUserBook } from '@/hooks/useLibrary';
import { BookCover } from '@/components/books/BookCover';
import { EditPersonalInfoModal } from '@/components/books/EditPersonalInfoModal';
import { ReadingProgressCard } from '@/components/reading/ReadingProgressCard';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { updateBookCoverUrl } from '@/services/books';
import { readingDate } from '@/lib/library';
import { formatVND, formatDateVN, STATUS_CONFIG } from '@/lib/utils';
import type { BookStatus } from '@/types/database';
import { toast } from 'sonner';

export default function BookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: book, isLoading, isError, refetch } = useBookDetail(id);
  const deleteBook = useDeleteUserBook();
  const updateBook = useUpdateUserBook();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [coverInput, setCoverInput] = useState<string | null>(null);
  const [savingCover, setSavingCover] = useState(false);

  const back = (
    <Link href="/app/library" className="inline-flex min-h-10 w-fit items-center gap-2 rounded-lg text-sm font-medium text-text-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
      <ArrowLeft aria-hidden="true" className="size-4" /> Tủ sách
    </Link>
  );

  if (isLoading) return <div className="space-y-4">{back}<Skeleton className="h-44 rounded-3xl" /><Skeleton className="h-36 rounded-3xl" /></div>;
  if (isError) return <div className="space-y-4">{back}<ErrorState title="Không tải được sách" onRetry={() => refetch()} /></div>;
  if (!book) return <div className="space-y-4">{back}<p className="py-8 text-center text-text-muted">Không tìm thấy cuốn sách này trong tủ sách.</p></div>;

  const activeCover = coverInput ?? book.cover_url ?? '';

  const saveCover = async (url: string | null) => {
    setSavingCover(true);
    try {
      await updateBookCoverUrl(book.book_id, url);
      await Promise.all([refetch(), queryClient.invalidateQueries({ queryKey: ['library'] })]);
      setCoverInput(null);
      toast.success(url ? 'Đã lưu ảnh bìa.' : 'Đã xoá ảnh bìa.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được ảnh bìa.');
    } finally {
      setSavingCover(false);
    }
  };

  const changeStatus = async (status: BookStatus) => {
    if (status === book.status || updateBook.isPending) return;
    try {
      const today = readingDate();
      await updateBook.mutateAsync({
        userBookId: book.id,
        updates: {
          status,
          started_reading_at: status === 'READING' && !book.started_reading_at ? today : book.started_reading_at,
          finished_reading_at: status === 'READ' ? today : book.finished_reading_at,
        },
      });
      await refetch();
      toast.success(`Đã chuyển sang ${STATUS_CONFIG[status].label.toLowerCase()}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không cập nhật được trạng thái.');
    }
  };

  const deleteEntry = async () => {
    try {
      await deleteBook.mutateAsync(book.id);
      toast.success('Đã xoá sách khỏi tủ sách.');
      router.push('/app/library');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không xoá được sách.');
    }
  };

  return (
    <div className="space-y-4">
      {back}
      <header className="flex min-w-0 items-start gap-3 rounded-3xl border border-border bg-card p-4 sm:items-center sm:gap-6 sm:p-5">
        <BookCover src={book.cover_url} title={book.title} author={book.author} size="fill" className="w-18 sm:w-29" />
        <div className="min-w-0 space-y-2">
          <h1 className="break-words text-[clamp(1.5rem,4.4vw,2.5rem)] font-bold leading-[1.12] tracking-[-0.04em] text-foreground [font-family:Georgia,serif]">{book.title}</h1>
          {book.subtitle && <p className="text-sm text-text-muted">{book.subtitle}</p>}
          {book.author && <p className="text-sm text-text-secondary">{book.author}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 max-w-45">
              <Select aria-label="Trạng thái sách" value={book.status} disabled={updateBook.isPending} onChange={(event) => changeStatus(event.target.value as BookStatus)}>
                {Object.entries(STATUS_CONFIG).map(([status, config]) => <option key={status} value={status}>{config.label}</option>)}
              </Select>
            </div>
            {book.rating !== null && book.rating > 0 && <span className="flex items-center gap-1 text-sm tabular-nums text-text-secondary"><Star aria-hidden="true" className="size-4 fill-warning text-warning" /> {book.rating}/5</span>}
          </div>
        </div>
      </header>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <ReadingProgressCard key={book.id} book={book} />
        <section aria-labelledby="book-notes-title" className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="book-notes-title" className="text-base font-bold text-foreground">Ghi chú &amp; đánh giá</h2>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}><Pencil aria-hidden="true" className="size-4" /> Sửa</Button>
          </div>
          <p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-text-secondary">{book.notes || 'Chưa ghi chú cho cuốn này.'}</p>
          {(book.started_reading_at || book.finished_reading_at) && (
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3">
              {book.started_reading_at && <Fact label="Bắt đầu đọc">{formatDateVN(book.started_reading_at)}</Fact>}
              {book.finished_reading_at && <Fact label="Đọc xong">{formatDateVN(book.finished_reading_at)}</Fact>}
            </dl>
          )}
        </section>
      </div>

      <Disclosure title="Thông tin ấn bản">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Fact label="Nhà xuất bản">{book.publisher ?? '—'}</Fact>
          <Fact label="Năm xuất bản">{book.release_year ?? '—'}</Fact>
          <Fact label="Số trang">{book.page_count ?? '—'}</Fact>
          <Fact label="ISBN-13">{book.isbn_13 ?? '—'}</Fact>
          <Fact label="ISBN-10">{book.isbn_10 ?? '—'}</Fact>
          <Fact label="Ngôn ngữ">{book.language?.toUpperCase() ?? 'VI'}</Fact>
        </dl>
        {book.description && <p className="whitespace-pre-line wrap-break-word text-sm leading-relaxed text-text-secondary">{book.description}</p>}
      </Disclosure>

      <Disclosure title="Thông tin mua sách">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Fact label="Nơi mua">{book.purchase_store ?? '—'}</Fact>
          <Fact label="Giá mua">{formatVND(book.purchase_price)}</Fact>
          <Fact label="Ngày mua">{formatDateVN(book.purchase_date)}</Fact>
        </dl>
        <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}><Pencil aria-hidden="true" className="size-4" /> Sửa thông tin cá nhân</Button>
      </Disclosure>

      <Disclosure title="Ảnh bìa & quản lý sách">
        <Input label="Link ảnh bìa" placeholder="https://…" value={activeCover} onChange={(event) => setCoverInput(event.target.value)} leftIcon={<ImageIcon aria-hidden="true" className="size-4" />} />
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => saveCover(activeCover.trim() || null)} disabled={savingCover || activeCover.trim() === (book.cover_url || '')}>{savingCover ? 'Đang lưu…' : 'Lưu ảnh bìa'}</Button>
          {book.cover_url && <Button variant="outline" size="sm" disabled={savingCover} onClick={() => saveCover(null)}>Gỡ ảnh bìa</Button>}
          <Button variant="ghost" size="sm" onClick={() => setDeleteOpen(true)} className="text-destructive"><Trash2 aria-hidden="true" className="size-4" /> Xoá khỏi tủ sách</Button>
        </div>
      </Disclosure>

      {editOpen && <EditPersonalInfoModal isOpen book={book} onClose={() => setEditOpen(false)} onSaved={() => refetch()} />}
      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={deleteEntry}
        title="Xoá sách khỏi tủ sách?"
        description={`Sách “${book.title}” cùng tiến độ và ghi chú cá nhân sẽ bị gỡ khỏi tủ sách.`}
        confirmText="Xoá khỏi tủ sách"
        isDestructive
        isLoading={deleteBook.isPending}
      />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs text-text-muted">{label}</dt><dd className="mt-0.5 wrap-break-word text-sm font-medium tabular-nums text-foreground">{children}</dd></div>;
}

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="rounded-2xl border border-border bg-card px-4 sm:px-5">
      <summary className="group flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        {title}<ChevronDown aria-hidden="true" className="size-4 text-text-muted group-open:rotate-180" />
      </summary>
      <div className="space-y-3 pb-4">{children}</div>
    </details>
  );
}
