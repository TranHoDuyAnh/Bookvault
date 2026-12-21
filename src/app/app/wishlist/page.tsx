'use client';

import { useState, useSyncExternalStore } from 'react';
import { Plus, Search, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { QuickEntry } from '@/components/layout/QuickEntry';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { WishlistCard } from '@/components/wishlist/WishlistCard';
import { WishlistDetails } from '@/components/wishlist/WishlistDetails';
import { WishlistEditor } from '@/components/wishlist/WishlistEditor';
import { PurchaseSimulation } from '@/components/wishlist/PurchaseSimulation';
import { useWishlist } from '@/hooks/useWishlist';
import { fold, matches } from '@/lib/search';
import { cn } from '@/lib/utils';
import { vietnamDateKey } from '@/lib/vietnamCalendar';
import { compareWishlistItems, WISHLIST_STATUSES } from '@/lib/wishlist';
import type { WishlistItem, WishlistStatus } from '@/types/wishlist';

const STATUSES = ['WATCHING', 'PURCHASED', 'DISMISSED'] as const;

function subscribeToDate(onChange: () => void) {
  const timer = window.setInterval(onChange, 30_000);
  document.addEventListener('visibilitychange', onChange);
  return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onChange); };
}

export default function WishlistPage() {
  const today = useSyncExternalStore(subscribeToDate, vietnamDateKey, () => null);
  const { items: query, loading, create, update } = useWishlist();
  const [status, setStatus] = useState<WishlistStatus>('WATCHING');
  const [search, setSearch] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [editor, setEditor] = useState<{ item?: WishlistItem } | null>(null);
  const items = query.data ?? [];
  const detail = items.find(({ id }) => id === detailId);
  const filtered = items.filter((item) => item.status === status && matches(item.title, fold(search))).sort(compareWishlistItems);
  const ready = !!today && query.isSuccess && !loading;
  const openAdd = () => setEditor({});

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-5">
      {ready && <QuickEntry entry="wishlist" open={openAdd} />}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="app-page-title">Muốn mua</h1>
        <Button size="sm" onClick={openAdd} disabled={!ready}><Plus aria-hidden="true" className="size-4" /> Thêm món</Button>
      </header>

      <section className="space-y-3" aria-label="Danh sách muốn mua">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-1.5">
            {STATUSES.map((value) => (
              <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}
                className={cn('min-h-10 cursor-pointer rounded-xl border border-border px-2.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ring sm:px-3 sm:text-sm',
                  status === value ? 'border-primary bg-accent text-accent-foreground' : 'bg-card text-text-secondary hover:bg-accent')}>
                {WISHLIST_STATUSES[value]}{ready && <span className="ml-1.5 tabular-nums text-text-muted">{items.filter((item) => item.status === value).length}</span>}
              </button>
            ))}
          </div>
          <div className="w-full sm:max-w-64">
            <Input aria-label="Tìm món" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm món…"
              leftIcon={<Search aria-hidden="true" className="size-4" />} />
          </div>
        </div>

        {query.isError ? (
          <ErrorState title="Không tải được danh sách muốn mua" description={query.error.message} onRetry={() => void query.refetch()} />
        ) : !ready ? (
          <div className="space-y-2" aria-label="Đang tải danh sách"><Skeleton className="h-25 rounded-2xl" /><Skeleton className="h-25 rounded-2xl" /></div>
        ) : filtered.length ? (
          <ul className="space-y-2">{filtered.map((item) => <WishlistCard key={item.id} item={item} today={today} onOpen={() => setDetailId(item.id)} />)}</ul>
        ) : (
          <EmptyState icon={<ShoppingBag aria-hidden="true" className="size-6" />}
            title={search.trim() ? 'Không tìm thấy món phù hợp' : status === 'WATCHING' ? 'Chưa có món đang theo dõi' : status === 'PURCHASED' ? 'Chưa có món đã mua' : 'Chưa có món bỏ qua'}
            description={search.trim() ? 'Thử tìm bằng tên khác hoặc đổi bộ lọc.' : status === 'WATCHING' ? 'Lưu món bạn đang cân nhắc để xem lại sau.' : 'Các món sẽ xuất hiện ở đây khi bạn đổi trạng thái.'}
            actionLabel={!search.trim() && status === 'WATCHING' ? 'Thêm món' : undefined} onAction={openAdd} />
        )}
      </section>

      {editor && today ? (
        <WishlistEditor item={editor.item} today={today} busy={create.isPending || update.isPending} onClose={() => setEditor(null)}
          onSave={async (draft) => {
            if (editor.item) {
              await update.mutateAsync({ item: editor.item, changes: draft });
              toast.success('Đã cập nhật món.');
            } else {
              await create.mutateAsync(draft);
              setStatus('WATCHING');
              setSearch('');
              toast.success('Đã thêm vào danh sách muốn mua.');
            }
            setEditor(null);
          }} />
      ) : simulating && detail && today ? (
        <PurchaseSimulation key={detail.id} item={detail} today={today} onClose={() => setSimulating(false)} />
      ) : detail && today && (
        <WishlistDetails key={detail.id} item={detail} today={today} busy={update.isPending} onClose={() => setDetailId(null)}
          onEdit={() => setEditor({ item: detail })}
          onSimulate={() => setSimulating(true)}
          onSavings={async (total) => {
            await update.mutateAsync({ item: detail, changes: { saved_amount: total } });
            toast.success('Đã cập nhật tiền để dành.');
          }}
          onStatus={async (next) => {
            await update.mutateAsync({ item: detail, changes: { status: next } });
            setDetailId(null);
            setStatus(next);
            toast.success(next === 'WATCHING' ? 'Đã theo dõi lại.' : next === 'PURCHASED' ? 'Đã đánh dấu mua.' : 'Đã bỏ qua món.');
          }} />
      )}
    </div>
  );
}
