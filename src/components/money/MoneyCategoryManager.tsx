'use client';

import { useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { CategoryIcon } from './CategoryIcon';
import { KindToggle, MoneyCategoryEditor } from './MoneyCategoryEditor';
import type { MoneyCategory, MoneyCategoryDraft, MoneyKind } from '@/types/money';

export type SaveCategory = (draft: MoneyCategoryDraft | Pick<MoneyCategory, 'is_archived'>, id?: string) => Promise<MoneyCategory>;

export function MoneyCategoryManager({ categories, busy, onClose, onSave }: {
  categories: MoneyCategory[];
  busy: boolean;
  onClose: () => void;
  onSave: SaveCategory;
}) {
  const [kind, setKind] = useState<MoneyKind>('EXPENSE');
  const [editor, setEditor] = useState<{ category?: MoneyCategory } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const visible = categories.filter((category) => category.kind === kind);

  async function archive(category: MoneyCategory) {
    setError(null);
    try { await onSave({ is_archived: !category.is_archived }, category.id); }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Không cập nhật được danh mục.'); }
  }

  if (editor) {
    return <MoneyCategoryEditor category={editor.category} initialKind={kind} busy={busy}
      onClose={() => setEditor(null)} onSave={async (draft) => {
        await onSave(draft, editor.category?.id);
        setKind(draft.kind);
        setEditor(null);
      }} />;
  }

  return (
    <Modal isOpen title="Danh mục thu chi" onClose={() => { if (!busy) onClose(); }} maxWidth="lg">
      <div className="space-y-3">
        <KindToggle value={kind} onChange={(next) => { setError(null); setKind(next); }} />
        <div className="flex justify-end">
          <Button size="sm" onClick={() => setEditor({})}><Plus aria-hidden="true" className="size-4" /> Thêm danh mục</Button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {!visible.length && <p className="rounded-xl bg-secondary p-3 text-sm text-text-muted">Nhóm này chưa có danh mục.</p>}
        <ul className="divide-y divide-border">
          {[...visible].sort((a, b) => Number(a.is_archived) - Number(b.is_archived)).map((category) => (
            <li key={category.id} className="flex min-h-14 items-center gap-2 py-1.5">
              <CategoryIcon icon={category.icon} color={category.color} />
              <div className="min-w-0 flex-1">
                <p className="wrap-break-word text-sm font-semibold">{category.name}</p>
                {category.is_archived && <p className="text-xs text-text-muted">Đã ẩn</p>}
              </div>
              <Button type="button" size="icon" variant="ghost" disabled={busy} aria-label={`Sửa ${category.name}`} onClick={() => setEditor({ category })}><Pencil aria-hidden="true" className="size-4" /></Button>
              <Button type="button" size="icon" variant="ghost" disabled={busy} aria-label={`${category.is_archived ? 'Khôi phục' : 'Ẩn'} ${category.name}`}
                title={category.is_archived ? 'Khôi phục danh mục' : 'Ẩn khi nhập khoản mới'} onClick={() => void archive(category)}>
                {category.is_archived ? <ArchiveRestore aria-hidden="true" className="size-4" /> : <Archive aria-hidden="true" className="size-4" />}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
