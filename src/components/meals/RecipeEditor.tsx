'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { parseMealQuantity, type MealRecipe } from '@/lib/mealPlanner';
import { cn } from '@/lib/utils';

interface DraftIngredient {
  id: number;
  name: string;
  quantity: string;
  unit: string;
}

export function RecipeEditor({ recipe, dateLabel, saving, onClose, onSave }: {
  recipe?: MealRecipe;
  dateLabel?: string;
  saving: boolean;
  onClose: () => void;
  onSave: (recipe: Omit<MealRecipe, 'id'>) => Promise<void>;
}) {
  const [title, setTitle] = useState(recipe?.title ?? '');
  const [rows, setRows] = useState<DraftIngredient[]>(() => recipe?.ingredients.map((ingredient, id) => ({
    id, name: ingredient.name, quantity: ingredient.quantity?.toString() ?? '', unit: ingredient.unit,
  })) ?? [{ id: 0, name: '', quantity: '', unit: '' }]);
  const nextRowId = useRef(rows.length);
  const [error, setError] = useState('');
  const ingredientsGrid = rows.length > 1
    ? 'grid grid-cols-[minmax(0,1fr)_3.5rem_3.75rem_2.75rem] gap-1.5 sm:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_2.75rem]'
    : 'grid grid-cols-[minmax(0,1fr)_3.5rem_3.75rem] gap-1.5 sm:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem]';

  function changeRow(id: number, field: 'name' | 'quantity' | 'unit', value: string) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, [field]: value } : row));
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || saving) return;
    setError('');
    try {
      const filled = rows.filter((row) => row.name.trim() || row.quantity.trim() || row.unit.trim());
      if (!filled.length || filled.some((row) => !row.name.trim())) throw new Error('Nhập tên cho từng nguyên liệu.');
      const ingredients = filled.map((row) => ({
        name: row.name.trim(),
        quantity: parseMealQuantity(row.quantity),
        unit: row.unit.trim(),
      }));
      await onSave({ title: trimmed, ingredients });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chưa lưu được món.');
    }
  }

  return (
    <Modal isOpen onClose={onClose} title={recipe ? 'Sửa món' : 'Tạo món'} description={dateLabel} maxWidth="lg">
      <form className="space-y-3" onSubmit={submit}>
        <Input label="Tên món" placeholder="Ví dụ: Gà xào nấm" value={title} required disabled={saving} maxLength={80}
          onChange={(event) => setTitle(event.target.value)} />
        <fieldset className="min-w-0 space-y-2" disabled={saving}>
          <legend className="mb-2 text-sm font-semibold">Nguyên liệu cho một lần nấu</legend>
          <div className={cn(ingredientsGrid, 'text-xs text-text-muted')} aria-hidden="true">
            <span>Tên</span><span>Số lượng</span><span>Đơn vị</span>
          </div>
          {rows.map((row, index) => (
            <div key={row.id} className={ingredientsGrid}>
              <Input aria-label={`Tên nguyên liệu ${index + 1}`} placeholder={index === 0 ? 'Ví dụ: Nấm' : undefined} value={row.name} maxLength={80}
                onChange={(event) => changeRow(row.id, 'name', event.target.value)} />
              <Input aria-label={`Số lượng ${index + 1}`} placeholder={index === 0 ? '200' : undefined} value={row.quantity} inputMode="decimal" maxLength={12} className="px-1.5"
                onChange={(event) => changeRow(row.id, 'quantity', event.target.value)} />
              <Input aria-label={`Đơn vị ${index + 1}`} placeholder={index === 0 ? 'g' : undefined} value={row.unit} maxLength={24} className="px-1.5"
                onChange={(event) => changeRow(row.id, 'unit', event.target.value)} />
              {rows.length > 1 && (
                <Button type="button" size="icon" variant="ghost" className="w-full"
                  aria-label={`Bỏ nguyên liệu ${index + 1}`} onClick={() => {
                    setRows((current) => current.filter(({ id }) => id !== row.id));
                    setError('');
                  }}>
                  <X aria-hidden="true" className="size-4" />
                </Button>
              )}
            </div>
          ))}
          <Button type="button" size="sm" variant="ghost" disabled={rows.length >= 40}
            onClick={() => setRows([...rows, { id: nextRowId.current++, name: '', quantity: '', unit: '' }])}>
            <Plus aria-hidden="true" className="size-4" /> Thêm nguyên liệu
          </Button>
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full sm:w-auto" disabled={saving || !title.trim()}>
          {saving ? 'Đang lưu…' : dateLabel ? 'Lưu và thêm món' : 'Lưu thay đổi'}
        </Button>
      </form>
    </Modal>
  );
}
