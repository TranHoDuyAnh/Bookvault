'use client';

import { QuickEntry } from '@/components/layout/QuickEntry';

import { useState } from 'react';
import { Film, Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { useCreateMediaEntry, useDeleteMediaEntry, useMediaEntries, useUpdateMediaEntry } from '@/hooks/useEntertainment';
import { MediaCard } from '@/components/entertainment/MediaCard';
import { MediaDetailsModal } from '@/components/entertainment/MediaDetailsModal';
import { MediaFormModal } from '@/components/entertainment/MediaFormModal';
import { MediaSpotlight } from '@/components/entertainment/MediaSpotlight';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useUser } from '@/hooks/useUser';
import { MEDIA_STATUSES, MEDIA_TYPES, matchesMediaSearch, mediaStatusUpdate } from '@/lib/entertainment';
import { cn } from '@/lib/utils';
import type { MediaEntry, MediaStatus, MediaType } from '@/types/database';

const STATUS_FILTERS = ['ALL', 'IN_PROGRESS', 'WISHLIST', 'COMPLETED', 'DROPPED'] as const;
const PAGE_SIZE = 15;
const titleSort = new Intl.Collator('vi', { sensitivity: 'base' });

type StatusFilter = MediaStatus | 'ALL';
type SortOrder = 'RECENT' | 'RATING' | 'TITLE';
type Dialog = { mode: 'add' } | { mode: 'details' | 'edit' | 'delete'; id: string };

export default function EntertainmentPage() {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [type, setType] = useState<MediaType | 'ALL'>('ALL');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOrder>('RECENT');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const { loading: authLoading } = useUser();
  const { data: entries = [], isLoading, isError, refetch } = useMediaEntries();
  const create = useCreateMediaEntry();
  const update = useUpdateMediaEntry();
  const remove = useDeleteMediaEntry();
  const busy = create.isPending || update.isPending || remove.isPending;
  const loading = authLoading || isLoading;

  const ordered = [...entries].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const featured = ordered.find((entry) => entry.status === 'IN_PROGRESS') ?? ordered.find((entry) => entry.status === 'WISHLIST');
  const narrowed = ordered.filter((entry) => (type === 'ALL' || entry.media_type === type) && matchesMediaSearch(entry, search));
  const counts = narrowed.reduce<Record<StatusFilter, number>>((totals, entry) => {
    totals.ALL++;
    totals[entry.status]++;
    return totals;
  }, { ALL: 0, IN_PROGRESS: 0, WISHLIST: 0, COMPLETED: 0, DROPPED: 0 });
  const results = narrowed.filter((entry) => status === 'ALL' || entry.status === status);
  if (sort === 'RATING') results.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  if (sort === 'TITLE') results.sort((a, b) => titleSort.compare(a.title, b.title));
  if (sort === 'RECENT' && status === 'COMPLETED') {
    results.sort((a, b) => (b.finished_at ?? '').localeCompare(a.finished_at ?? ''));
  }

  const selected = dialog && 'id' in dialog ? entries.find((entry) => entry.id === dialog.id) : undefined;
  const reset = () => {
    setType('ALL');
    setStatus('ALL');
    setSearch('');
    setVisible(PAGE_SIZE);
  };
  const close = () => {
    if (!busy) setDialog(null);
  };
  const save = async (data: Partial<MediaEntry>) => {
    if (busy) return;
    try {
      const saved = selected
        ? await update.mutateAsync({ id: selected.id, updates: data })
        : await create.mutateAsync(data);
      setDialog({ mode: 'details', id: saved.id });
      toast.success(selected ? 'Đã lưu thay đổi.' : 'Đã thêm vào thư viện.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được mục này.');
    }
  };
  const changeStatus = async (next: MediaStatus) => {
    if (!selected || busy) return;
    try {
      await update.mutateAsync({ id: selected.id, updates: mediaStatusUpdate(selected, next) });
      toast.success(next === 'COMPLETED' ? 'Đã đánh dấu hoàn thành.' : 'Đã chuyển sang Đang theo dõi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không đổi được trạng thái.');
    }
  };
  const deleteEntry = async () => {
    if (!selected || busy) return;
    try {
      await remove.mutateAsync(selected.id);
      setDialog(null);
      toast.success('Đã xoá khỏi thư viện.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không xoá được mục này.');
    }
  };

  return (
    <div className="space-y-5">
      <QuickEntry entry="media" open={() => setDialog({ mode: 'add' })} />
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h1 className="app-page-title">Giải trí &amp; Văn hoá</h1>
        <Button variant="outline" className="shrink-0" onClick={() => setDialog({ mode: 'add' })}>
          <Plus aria-hidden="true" className="size-4" /> Thêm mục
        </Button>
      </header>

      <MediaSpotlight
        featured={featured}
        empty={!isError && entries.length === 0}
        loading={loading}
        onOpen={() => featured && setDialog({ mode: 'details', id: featured.id })}
        onAdd={() => setDialog({ mode: 'add' })}
      />

      <section id="media-library" aria-labelledby="media-library-title" className="scroll-mt-20 space-y-4 rounded-[1.5rem] border border-border bg-card p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 id="media-library-title" className="text-lg font-bold tracking-tight text-foreground">Thư viện của bạn</h2>
          {!loading && !isError && <span aria-live="polite" className="sr-only">{results.length} mục khớp bộ lọc</span>}
        </div>
        <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              aria-pressed={status === filter}
              onClick={() => { setStatus(filter); setVisible(PAGE_SIZE); }}
              className={cn(
                'min-h-10 cursor-pointer rounded-xl px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3',
                status === filter ? 'bg-[#542733] text-[#ffe2b3] dark:bg-[#f6cf94] dark:text-[#351922]' : 'bg-secondary text-text-secondary hover:bg-accent hover:text-foreground',
              )}
            >
              {filter === 'ALL' ? 'Tất cả' : MEDIA_STATUSES[filter]}
              {!loading && !isError && <span className="ml-1.5 tabular-nums opacity-80">{counts[filter]}</span>}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
          <div className="relative col-span-2 sm:col-span-1">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-text-muted" />
            <Input
              aria-label="Tìm trong thư viện"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setVisible(PAGE_SIZE); }}
              placeholder="Tìm tên, thể loại, nền tảng…"
              className="rounded-lg pl-9 pr-10"
            />
            {search && (
              <button type="button" aria-label="Xoá tìm kiếm" onClick={() => { setSearch(''); setVisible(PAGE_SIZE); }} className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center rounded-lg text-text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>
          <Select aria-label="Loại nội dung" value={type} onChange={(event) => { setType(event.target.value as MediaType | 'ALL'); setVisible(PAGE_SIZE); }}>
            <option value="ALL">Mọi loại</option>
            {Object.entries(MEDIA_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Select aria-label="Sắp xếp" value={sort} onChange={(event) => { setSort(event.target.value as SortOrder); setVisible(PAGE_SIZE); }}>
            <option value="RECENT">{status === 'COMPLETED' ? 'Mới hoàn thành' : 'Mới cập nhật'}</option>
            <option value="RATING">Điểm cao nhất</option>
            <option value="TITLE">Tên A–Z</option>
          </Select>
        </div>

        {loading ? (
          <div aria-label="Đang tải thư viện" className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="aspect-[3/4] w-full rounded-2xl" />)}
          </div>
        ) : isError ? (
          <ErrorState title="Không tải được thư viện" onRetry={() => refetch()} />
        ) : results.length === 0 ? (
          <EmptyState
            icon={<Film aria-hidden="true" className="size-6" />}
            title={entries.length ? 'Không có mục khớp bộ lọc' : 'Thư viện đang trống'}
            description={entries.length ? 'Thử đổi trạng thái, loại nội dung hoặc từ khoá.' : 'Lưu một bộ phim, game, podcast hoặc nội dung bạn muốn xem lại.'}
            actionLabel={entries.length ? 'Xoá bộ lọc' : 'Thêm mục'}
            onAction={entries.length ? reset : () => setDialog({ mode: 'add' })}
          />
        ) : (
          <ul className="grid grid-cols-2 items-start gap-x-3 gap-y-4 sm:grid-cols-4 xl:grid-cols-5">
            {results.slice(0, visible).map((entry) => (
              <MediaCard key={entry.id} item={entry} onOpen={() => setDialog({ mode: 'details', id: entry.id })} />
            ))}
          </ul>
        )}
        {visible < results.length && (
          <Button variant="outline" className="mx-auto flex" onClick={() => setVisible(visible + PAGE_SIZE)}>Xem thêm</Button>
        )}
      </section>

      {dialog?.mode === 'add' && (
        <MediaFormModal
          key="add"
          initialType={type === 'ALL' ? undefined : type}
          initialStatus={status === 'ALL' ? undefined : status}
          busy={busy}
          onClose={close}
          onSave={save}
        />
      )}
      {selected && dialog?.mode === 'edit' && (
        <MediaFormModal
          key={selected.id}
          item={selected}
          busy={busy}
          onClose={() => { if (!busy) setDialog({ mode: 'details', id: selected.id }); }}
          onSave={save}
        />
      )}
      {selected && dialog?.mode === 'details' && (
        <MediaDetailsModal
          item={selected}
          busy={busy}
          onClose={close}
          onChangeStatus={changeStatus}
          onEdit={() => setDialog({ mode: 'edit', id: selected.id })}
          onDelete={() => setDialog({ mode: 'delete', id: selected.id })}
        />
      )}
      {selected && dialog?.mode === 'delete' && (
        <ConfirmDialog
          isOpen
          onClose={() => {
            if (!busy) setDialog((current) => current?.mode === 'delete' ? { mode: 'details', id: current.id } : current);
          }}
          onConfirm={deleteEntry}
          title="Xoá khỏi thư viện?"
          description={`Mục “${selected.title}” cùng nhận xét và ghi chú sẽ bị xoá.`}
          isDestructive
          isLoading={busy}
          confirmText="Xoá mục"
        />
      )}
    </div>
  );
}
