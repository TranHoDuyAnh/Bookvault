'use client';

import { useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { MealRecipe } from '@/lib/mealPlanner';
import { fold, matches } from '@/lib/search';

export function RecipePicker({ dateLabel, recipes, busy, activeRecipe, onClose, onPick, onEdit, onCreate }: {
  dateLabel: string;
  recipes: MealRecipe[];
  busy: boolean;
  activeRecipe?: string;
  onClose: () => void;
  onPick: (recipe: MealRecipe) => void;
  onEdit: (recipe: MealRecipe) => void;
  onCreate: () => void;
}) {
  const [search, setSearch] = useState('');
  const query = fold(search);
  const visible = recipes.filter((recipe) => matches(recipe.title, query));

  return (
    <Modal isOpen title="Thêm món" description={dateLabel} onClose={onClose}>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Input aria-label="Tìm món đã lưu" placeholder="Tìm món…" value={search} disabled={busy}
            onChange={(event) => setSearch(event.target.value)} leftIcon={<Search className="size-4" aria-hidden="true" />} />
          <Button type="button" size="sm" variant="outline" className="min-h-11 shrink-0" disabled={busy} onClick={onCreate}>
            <Plus aria-hidden="true" className="size-4" /> Tạo món
          </Button>
        </div>
        {visible.length === 0 ? (
          <p className="px-1 py-2 text-sm text-text-muted">Chưa tìm thấy món này.</p>
        ) : (
          <ul aria-label="Món đã lưu" className="divide-y divide-border">
            {visible.map((recipe) => (
              <li key={recipe.id} className="flex min-w-0 items-center gap-1">
                <button type="button" disabled={busy} onClick={() => onPick(recipe)} aria-label={`Thêm ${recipe.title}`}
                  className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 rounded-lg px-2 text-left focus-visible:outline-2 focus-visible:outline-ring hover:bg-accent disabled:opacity-70">
                  <span className="min-w-0 wrap-break-word text-sm font-semibold">{recipe.title}</span>
                  {busy && activeRecipe === recipe.id ? <span role="status" className="shrink-0 text-xs text-text-muted">Đang thêm…</span>
                    : <Plus aria-hidden="true" className="size-4 shrink-0 text-primary" />}
                </button>
                <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11 shrink-0" disabled={busy}
                  aria-label={`Sửa ${recipe.title}`} onClick={() => onEdit(recipe)}>
                  <Pencil aria-hidden="true" className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
