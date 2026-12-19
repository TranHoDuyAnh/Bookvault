'use client';

import { useState, type FormEvent } from 'react';
import { Check, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { CategoryIcon, MONEY_ICONS } from './CategoryIcon';
import { hexToRgb, MONEY_KINDS, rgbToHex } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { MoneyCategory, MoneyCategoryDraft, MoneyKind } from '@/types/money';

const SWATCHES = [
  ['Đỏ', '#d76262'], ['Cam', '#e79b46'], ['Vàng', '#edcc57'], ['Lục', '#8fbc63'],
  ['Bạc hà', '#51bd91'], ['Xanh ngọc', '#58b7b8'], ['Xanh trời', '#6ca6e8'], ['Lam', '#5688e9'],
  ['Chàm', '#7774d9'], ['Tím', '#9a82dc'], ['Hồng', '#db71aa'], ['Xám', '#8796aa'],
] as const;

export function MoneyCategoryEditor({ category, initialKind, lockedKind, busy, onClose, onSave }: {
  category?: MoneyCategory;
  initialKind: MoneyKind;
  lockedKind?: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (draft: MoneyCategoryDraft) => Promise<void>;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [kind, setKind] = useState(category?.kind ?? initialKind);
  const [rgb, setRgb] = useState(() => hexToRgb(category?.color ?? '#5688e9'));
  const [icon, setIcon] = useState(category?.icon ?? 'tag');
  const [error, setError] = useState<string | null>(null);
  const color = rgbToHex(rgb);
  const viewColor = color ?? '#8796aa';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !color || busy) return;
    setError(null);
    try { await onSave({ name: name.trim(), kind, color, icon }); }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Không lưu được danh mục.'); }
  }

  return (
    <Modal isOpen title={category ? 'Sửa danh mục' : 'Thêm danh mục'} onClose={() => { if (!busy) onClose(); }} maxWidth="lg">
      <form onSubmit={submit} className="space-y-5">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-background p-3">
          <CategoryIcon color={viewColor} icon={icon} className="size-11" />
          <div className="min-w-0">
            <p className="wrap-break-word text-sm font-bold">{name.trim() || 'Tên danh mục'}</p>
            <p className="text-xs text-text-muted">{MONEY_KINDS[kind]} · {viewColor.toUpperCase()}</p>
          </div>
        </div>
        <Input label="Tên danh mục" value={name} onChange={(event) => setName(event.target.value)} required maxLength={40} placeholder="Ví dụ Cà phê" />
        {!category && !lockedKind && (
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold">Loại danh mục</legend>
            <KindToggle value={kind} onChange={setKind} />
          </fieldset>
        )}
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold">Màu danh mục</legend>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {SWATCHES.map(([label, swatch]) => (
              <button key={swatch} type="button" title={label} aria-label={label} aria-pressed={swatch === color}
                className={cn('grid min-h-11 min-w-0 place-items-center rounded-lg border hover:border-primary', swatch === color ? 'border-primary bg-accent' : 'border-transparent')}
                onClick={() => setRgb(hexToRgb(swatch))}>
                <span className="grid size-6 place-items-center rounded-full border border-black/15" style={{ backgroundColor: swatch }}>
                  {swatch === color && <Check aria-hidden="true" className="size-4 rounded-full bg-white p-0.5 text-black" />}
                </span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_auto] items-end gap-2">
            {['R', 'G', 'B'].map((channel, index) => (
              <Input key={channel} label={channel} type="number" inputMode="numeric" min={0} max={255} step={1} required value={rgb[index]}
                onChange={(event) => setRgb(rgb.map((value, i) => index === i ? event.target.value : value))} />
            ))}
            <input type="color" aria-label="Bảng chọn màu RGB" value={viewColor}
              className="size-11 cursor-pointer rounded-md border border-input bg-card p-1 md:size-9"
              onChange={(event) => setRgb(hexToRgb(event.target.value))} />
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Biểu tượng</legend>
          <div className="grid max-h-52 grid-cols-6 gap-1.5 overflow-y-auto overscroll-contain rounded-xl border border-border bg-background p-1.5 sm:grid-cols-8">
            {MONEY_ICONS.map(([id, label, Icon]) => (
              <button key={id} type="button" title={label} aria-label={label} aria-pressed={icon === id} onClick={() => setIcon(id)}
                className={cn('grid min-h-11 min-w-0 place-items-center rounded-lg border hover:bg-accent',
                  icon === id ? 'border-primary bg-accent text-primary' : 'border-transparent text-text-secondary')}>
                <Icon aria-hidden="true" className="size-5" />
              </button>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={!name.trim() || !color || busy}><Save aria-hidden="true" className="size-4" /> {busy ? 'Đang lưu…' : 'Lưu danh mục'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function KindToggle({ value, onChange }: { value: MoneyKind; onChange: (kind: MoneyKind) => void }) {
  return (
    <div role="group" aria-label="Thu hoặc chi" className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
      {(['EXPENSE', 'INCOME'] as const).map((kind) => (
        <button key={kind} type="button" aria-pressed={value === kind} onClick={() => onChange(kind)}
          className={cn('min-h-11 rounded-lg border border-transparent px-3 text-sm font-semibold text-text-secondary',
            value === kind && 'border-border bg-card text-foreground shadow-sm')}>
          {MONEY_KINDS[kind]}
        </button>
      ))}
    </div>
  );
}
