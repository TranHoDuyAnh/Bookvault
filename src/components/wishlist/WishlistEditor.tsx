'use client';

import { useRef, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { isMoneyDate, parseMoneyAmount } from '@/lib/money';
import { WISHLIST_PRIORITIES, wishlistHttpsUrl, wishlistReviewDate } from '@/lib/wishlist';
import type { WishlistDraft, WishlistItem } from '@/types/wishlist';
import { WishlistImage } from './WishlistImage';

const REVIEW_PRESETS = [3, 7, 14];

export function WishlistEditor({ item, today, busy, onClose, onSave }: {
  item?: WishlistItem;
  today: string;
  busy: boolean;
  onClose: () => void;
  onSave: (draft: WishlistDraft) => Promise<void>;
}) {
  const nameInput = useRef<HTMLInputElement>(null);
  const options = useRef<HTMLDetailsElement>(null);
  const [title, setTitle] = useState(item?.title ?? '');
  const [target, setTarget] = useState(item?.target_price?.toString() ?? '');
  const [image, setImage] = useState(item?.image_url ?? '');
  const [reviewOn, setReviewOn] = useState(item?.review_on ?? '');
  const [purchaseDate, setPurchaseDate] = useState(item?.purchase_date ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const imageUrl = wishlistHttpsUrl(image);

  function clearError(field: string) {
    setErrors((current) => ({ ...current, [field]: '', save: '' }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !title.trim()) return;
    const data = new FormData(event.currentTarget);
    const goal = String(data.get('goal') ?? '').trim();
    const product = String(data.get('product') ?? '').trim();
    const targetPrice = parseMoneyAmount(target);
    const savingsGoal = parseMoneyAmount(goal);
    const productUrl = wishlistHttpsUrl(product);
    const invalid: Record<string, string> = {};
    if (target.trim() && targetPrice === null) invalid.target = 'Nhập giá bằng số nguyên đồng.';
    if (image.trim() && !imageUrl) invalid.image = 'Nhập URL ảnh bắt đầu bằng https://.';
    if (goal && savingsGoal === null) invalid.goal = 'Nhập mục tiêu bằng số nguyên đồng.';
    if (product && !productUrl) invalid.product = 'Nhập link nơi bán bắt đầu bằng https://.';
    if (purchaseDate && !isMoneyDate(purchaseDate)) invalid.purchase = 'Nhập ngày dự kiến hợp lệ.';
    if (reviewOn && !isMoneyDate(reviewOn)) invalid.review = 'Nhập ngày xem lại hợp lệ.';
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) {
      if (options.current && (invalid.goal || invalid.product || invalid.purchase || invalid.review)) options.current.open = true;
      return;
    }
    try {
      await onSave({
        title: title.trim(), priority: data.get('priority') as WishlistDraft['priority'],
        target_price: targetPrice, savings_goal: savingsGoal, image_url: imageUrl, product_url: productUrl,
        purchase_date: purchaseDate || null, review_on: reviewOn || null,
      });
    } catch (error) {
      setErrors({ save: error instanceof Error ? error.message : 'Không lưu được món này.' });
    }
  }

  return (
    <Modal isOpen onClose={() => { if (!busy) onClose(); }} title={item ? 'Sửa món' : 'Thêm món'} maxWidth="md" initialFocus={nameInput}>
      <form onSubmit={submit} className="space-y-4">
        <Input ref={nameInput} label="Tên sản phẩm" value={title} onChange={(event) => setTitle(event.target.value)}
          placeholder="Ví dụ Tai nghe chống ồn" required maxLength={120} />
        <Input label="Giá mục tiêu (₫)" value={target} onChange={(event) => { setTarget(event.target.value); clearError('target'); }}
          inputMode="numeric" maxLength={18} placeholder="Ví dụ 2.500.000" error={errors.target} />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <Input label="Link ảnh sản phẩm" value={image} onChange={(event) => { setImage(event.target.value); clearError('image'); }}
              inputMode="url" maxLength={2048} placeholder="https://…" error={errors.image} />
          </div>
          {imageUrl && <WishlistImage url={imageUrl} className="size-20" preview />}
        </div>

        <details ref={options} className="rounded-xl border border-border px-3"
          onInvalidCapture={(event) => { event.currentTarget.open = true; }}>
          <summary className="group flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium [&::-webkit-details-marker]:hidden">
            Tùy chọn <ChevronDown aria-hidden="true" className="size-4 text-text-muted group-open:rotate-180" />
          </summary>
          <div className="space-y-4 pb-3">
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <Select name="priority" label="Mức độ cần thiết" defaultValue={item?.priority ?? 'USEFUL'}>
                {Object.entries(WISHLIST_PRIORITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
              <Input label="Ngày dự kiến mua" type="date" min="1900-01-01" max="9999-12-31" value={purchaseDate}
                onChange={(event) => { setPurchaseDate(event.target.value); clearError('purchase'); }} error={errors.purchase} />
              <Input name="goal" label="Mục tiêu để dành (₫)" inputMode="numeric" defaultValue={item?.savings_goal?.toString() ?? ''}
                maxLength={18} placeholder="Mặc định theo giá mục tiêu" onChange={() => clearError('goal')} error={errors.goal} />
              <Input name="product" label="Link nơi bán" inputMode="url" defaultValue={item?.product_url ?? ''}
                maxLength={2048} placeholder="https://…" onChange={() => clearError('product')} error={errors.product} />
            </div>
            <fieldset className="space-y-2 border-t border-border pt-3">
              <legend className="text-sm font-medium">Thời gian cân nhắc</legend>
              <div className="flex flex-wrap gap-1.5">
                {REVIEW_PRESETS.map((days) => {
                  const date = wishlistReviewDate(today, days);
                  return (
                    <Button key={days} size="sm" variant={reviewOn === date ? 'secondary' : 'outline'} type="button"
                      aria-pressed={reviewOn === date} onClick={() => { setReviewOn(date); clearError('review'); }}>{days} ngày</Button>
                  );
                })}
                {reviewOn && <Button type="button" variant="ghost" size="sm" onClick={() => { setReviewOn(''); clearError('review'); }}>Bỏ mốc</Button>}
              </div>
              <Input label="Ngày xem lại" type="date" min="1900-01-01" max="9999-12-31" value={reviewOn}
                onChange={(event) => { setReviewOn(event.target.value); clearError('review'); }} error={errors.review} />
              {isMoneyDate(purchaseDate) && isMoneyDate(reviewOn) && purchaseDate < reviewOn && (
                <p className="text-xs text-warning">Ngày mua dự kiến trước mốc xem lại {calendarDateLabel(reviewOn)}.</p>
              )}
            </fieldset>
          </div>
        </details>
        {errors.save && <p role="alert" className="text-sm text-destructive">{errors.save}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Hủy</Button>
          <Button type="submit" disabled={busy || !title.trim()}>{busy ? 'Đang lưu…' : item ? 'Lưu thay đổi' : 'Thêm món'}</Button>
        </div>
      </form>
    </Modal>
  );
}
