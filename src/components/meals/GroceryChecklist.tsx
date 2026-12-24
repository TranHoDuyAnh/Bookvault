'use client';

import { useState } from 'react';
import { Check, Plus, ShoppingBasket } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { groceryQuantityLabel, type GroceryItem } from '@/lib/mealPlanner';
import { cn } from '@/lib/utils';

export function GroceryChecklist({ items, pending, busy, onToggle, onAddMeal }: {
  items: GroceryItem[];
  pending: (string | undefined)[];
  busy: boolean;
  onToggle: (item: GroceryItem) => void;
  onAddMeal: () => void;
}) {
  const [hideBought, setHideBought] = useState(false);
  const bought = items.filter((item) => item.checked).length;
  const remaining = items.length - bought;
  const visible = hideBought ? items.filter((item) => !item.checked) : items;

  if (items.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <ShoppingBasket aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <div>
            <h2 className="text-sm font-semibold">Chưa có nguyên liệu cần mua</h2>
            <p className="text-xs text-text-muted">Thêm món để tự tạo danh sách.</p>
          </div>
        </div>
        <Button type="button" size="sm" className="min-h-11" disabled={busy} onClick={onAddMeal}>
          <Plus aria-hidden="true" className="size-4" /> Thêm món
        </Button>
      </div>
    );
  }

  return (
    <section aria-labelledby="grocery-heading">
      <div className="flex min-h-12 items-center justify-between gap-2 px-3 sm:px-4">
        <div>
          <h2 id="grocery-heading" className="text-sm font-semibold">
            {remaining === 0 ? 'Đã mua đủ' : `Còn ${remaining} nguyên liệu`}
          </h2>
          <p role="status" className="text-xs tabular-nums text-text-muted">
            {bought}/{items.length} đã mua{pending.length > 0 && ' · Đang lưu…'}
          </p>
        </div>
        {bought > 0 && (
          <Button type="button" size="sm" variant="ghost" className="min-h-11 px-2 text-primary"
            onClick={() => setHideBought(!hideBought)}>
            {hideBought ? 'Hiện đã mua' : 'Ẩn đã mua'}
          </Button>
        )}
      </div>
      <div className="h-1 bg-secondary" aria-hidden="true">
        <div className="h-full bg-primary" style={{ width: `${bought / items.length * 100}%` }} />
      </div>
      <ul aria-label="Nguyên liệu đi chợ" className="divide-y divide-border">
        {visible.map((item) => {
          const quantity = groceryQuantityLabel(item);
          const saving = pending.includes(item.key);
          return (
            <li key={item.key}>
              <label className={cn('flex min-h-12 items-center gap-3 px-3 py-2 transition-colors sm:px-4',
                'hover:bg-accent/60 has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring',
                saving ? 'cursor-wait' : 'cursor-pointer', item.checked && 'bg-secondary/45')}>
                <input type="checkbox" className="peer sr-only" checked={item.checked} aria-disabled={saving}
                  onChange={() => { if (!saving) onToggle(item); }} />
                <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-md border border-input bg-card peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground">
                  {item.checked && <Check aria-hidden="true" className="size-3.5" />}
                </span>
                <span className={cn('min-w-0 flex-1 wrap-break-word text-sm font-medium', item.checked && 'text-text-muted line-through')}>{item.name}</span>
                {quantity && <span className="max-w-28 wrap-break-word text-right text-sm font-medium tabular-nums text-text-secondary">{quantity}</span>}
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
