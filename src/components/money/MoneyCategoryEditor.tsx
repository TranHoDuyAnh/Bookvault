'use client';

import { useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { CategoryIcon, MONEY_ICONS } from './CategoryIcon';
import { ColorPicker } from '@/components/ui/ColorPicker';
import { hexToHsv, hsvToHex } from '@/lib/color';
import { MONEY_KINDS } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { MoneyCategory, MoneyCategoryDraft, MoneyKind } from '@/types/money';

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
  const [pickerColor, setPickerColor] = useState(() => hexToHsv(category?.color ?? '#5688e9'));
  const [icon, setIcon] = useState(category?.icon ?? 'tag');
  const [error, setError] = useState<string | null>(null);
  const color = hsvToHex(pickerColor);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setError(null);
    try { await onSave({ name: name.trim(), kind, color, icon }); }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Không lưu được danh mục.'); }
  }

  return (
    <Modal isOpen title={category ? 'Sửa danh mục' : 'Thêm danh mục'} onClose={() => { if (!busy) onClose(); }} maxWidth="lg">
      <form onSubmit={submit} className="space-y-5">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-background p-3">
          <CategoryIcon color={color} icon={icon} className="size-11" />
          <div className="min-w-0">
            <p className="wrap-break-word text-sm font-bold">{name.trim() || 'Tên danh mục'}</p>
            <p className="text-xs text-text-muted">{MONEY_KINDS[kind]}</p>
          </div>
        </div>
        <Input label="Tên danh mục" value={name} onChange={(event) => setName(event.target.value)} required maxLength={40} placeholder="Ví dụ Cà phê" />
        {!category && !lockedKind && (
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold">Loại danh mục</legend>
            <KindToggle value={kind} onChange={setKind} />
          </fieldset>
        )}
        <ColorPicker label="Màu danh mục" value={pickerColor} onChange={setPickerColor} />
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
          <Button type="submit" disabled={!name.trim() || busy}><Save aria-hidden="true" className="size-4" /> {busy ? 'Đang lưu…' : 'Lưu danh mục'}</Button>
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
