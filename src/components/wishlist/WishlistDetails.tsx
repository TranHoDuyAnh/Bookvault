'use client';

import { useState, type FormEvent } from 'react';
import { Calculator, ExternalLink, Pencil, PiggyBank } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { formatMoney, MAX_MONEY_AMOUNT, parseMoneyAmount } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { WISHLIST_PRIORITIES, WISHLIST_STATUSES, wishlistHttpsUrl, wishlistReviewLabel } from '@/lib/wishlist';
import type { WishlistItem, WishlistStatus } from '@/types/wishlist';
import { WishlistImage } from './WishlistImage';
import { WishlistProgress } from './WishlistProgress';

export function WishlistDetails({ item, today, busy, onClose, onEdit, onSimulate, onSavings, onStatus }: {
  item: WishlistItem;
  today: string;
  busy: boolean;
  onClose: () => void;
  onEdit: () => void;
  onSimulate: () => void;
  onSavings: (total: number) => Promise<void>;
  onStatus: (status: WishlistStatus) => Promise<void>;
}) {
  const [recording, setRecording] = useState(false);
  const [savingsMode, setSavingsMode] = useState('add');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const watching = item.status === 'WATCHING';
  const productUrl = item.product_url ? wishlistHttpsUrl(item.product_url) : null;

  async function saveSavings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const replacing = savingsMode === 'total';
    const entered = replacing && /^0+$/.test(amount.trim()) ? 0 : parseMoneyAmount(amount);
    if (entered === null) {
      setError('Nhập số tiền bằng số nguyên đồng.');
      return;
    }
    const total = replacing ? entered : item.saved_amount + entered;
    if (total > MAX_MONEY_AMOUNT) {
      setError(`Số tiền để dành tối đa là ${formatMoney(MAX_MONEY_AMOUNT)}.`);
      return;
    }
    try {
      await onSavings(total);
      setRecording(false);
      setAmount('');
      setError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được số tiền để dành.');
    }
  }

  async function changeStatus(status: WishlistStatus) {
    if (busy) return;
    setError('');
    try {
      await onStatus(status);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không đổi được trạng thái.');
    }
  }

  return (
    <Modal isOpen title={item.title} maxWidth="md" onClose={() => { if (!busy) onClose(); }}>
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <WishlistImage url={item.image_url} className="size-24 sm:size-28" />
          <div className="min-w-0 space-y-2 py-0.5">
            <div className="flex flex-wrap gap-1.5">
              <Badge>{WISHLIST_PRIORITIES[item.priority]}</Badge>
              <Badge variant={item.status === 'PURCHASED' ? 'success' : 'outline'}>{WISHLIST_STATUSES[item.status]}</Badge>
            </div>
            {item.target_price !== null && <p className="text-sm text-text-secondary">Giá mục tiêu <strong className="text-foreground">{formatMoney(item.target_price)}</strong></p>}
            {productUrl && (
              <a href={productUrl} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1 rounded text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                Mở link nơi bán <ExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            )}
          </div>
        </div>

        {(item.purchase_date || item.review_on) && (
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            {item.purchase_date && <div><dt className="text-xs text-text-muted">Dự kiến mua</dt><dd>{calendarDateLabel(item.purchase_date)}</dd></div>}
            {item.review_on && <div><dt className="text-xs text-text-muted">Ngày xem lại</dt>
              <dd>{calendarDateLabel(item.review_on)}</dd>
              {watching && <dd className={`text-xs ${item.review_on <= today ? 'font-semibold text-warning' : 'text-text-muted'}`}>{wishlistReviewLabel(item.review_on, today)}</dd>}
            </div>}
          </dl>
        )}

        <section aria-label="Tiền để dành" className="space-y-3 rounded-xl border border-border p-3">
          <WishlistProgress item={item} always />
          {watching && !recording && (
            <Button variant="outline" size="sm" onClick={() => { setRecording(true); setSavingsMode('add'); setError(''); }} disabled={busy}>
              <PiggyBank aria-hidden="true" className="size-4" /> Ghi tiền để dành
            </Button>
          )}
          {watching && recording && (
            <form onSubmit={saveSavings} className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <Select aria-label="Cách ghi tiền để dành" value={savingsMode} onChange={(event) => { setSavingsMode(event.target.value); setAmount(''); setError(''); }}>
                  <option value="add">Cộng thêm</option>
                  <option value="total">Sửa tổng đã để dành</option>
                </Select>
                <Input aria-label="Số tiền để dành" value={amount} onChange={(event) => { setAmount(event.target.value); setError(''); }}
                  inputMode="numeric" maxLength={18} placeholder="Số tiền (₫)" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { setRecording(false); setAmount(''); setError(''); }}>Hủy</Button>
                <Button type="submit" size="sm" disabled={busy || !amount.trim()}>Lưu số tiền</Button>
              </div>
            </form>
          )}
        </section>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" size="sm" onClick={onEdit} disabled={busy}><Pencil aria-hidden="true" className="size-3.5" /> Sửa món</Button>
          {watching ? (
            <>
              <Button type="button" variant="outline" size="sm" onClick={onSimulate} disabled={busy}><Calculator aria-hidden="true" className="size-3.5" /> Thử mua</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => void changeStatus('DISMISSED')} disabled={busy}>Bỏ qua</Button>
              <Button type="button" size="sm" onClick={() => void changeStatus('PURCHASED')} disabled={busy}>Đánh dấu đã mua</Button>
            </>
          ) : <Button type="button" size="sm" onClick={() => void changeStatus('WATCHING')} disabled={busy}>Theo dõi lại</Button>}
        </div>
      </div>
    </Modal>
  );
}
