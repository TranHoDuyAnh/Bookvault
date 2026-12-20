'use client';

import { useState, type FormEvent } from 'react';
import { Folder, FolderPlus, Plus, Settings2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type { WorkspaceAction } from '@/services/workspace';
import type { WorkspaceFolder, WorkspaceSpace } from '@/types/workspace';

type Target = { type: 'space' | 'folder'; id?: string; name: string; spaceId?: string };

export function WorkspaceCatalog({ spaces, folders, space, folder, onSpace, onFolder, busy, onAction }: {
  spaces: WorkspaceSpace[];
  folders: WorkspaceFolder[];
  space?: string;
  folder?: string;
  onSpace: (value?: string) => void;
  onFolder: (value?: string) => void;
  busy: boolean;
  onAction: (action: WorkspaceAction) => Promise<void | boolean>;
}) {
  const [editor, setEditor] = useState<Target | null>(null);
  const [deleting, setDeleting] = useState<Target | null>(null);
  const [error, setError] = useState('');
  const selectedSpace = spaces.find(({ id }) => id === space);
  const selectedFolder = folders.find(({ id }) => id === folder);
  const visibleFolders = folders.filter(({ space_id }) => space_id === space);

  function open(target: Target) { setError(''); setEditor(target); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || !editor.name.trim() || busy) return;
    try {
      const { id, spaceId } = editor;
      const name = editor.name.trim();
      if (editor.type === 'folder' && spaceId) await onAction({ type: 'save-folder', id, name, spaceId });
      else if (editor.type === 'space') await onAction({ type: 'save-space', id, name });
      else return;
      toast.success('Đã lưu.');
      setEditor(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được.');
    }
  }

  return (
    <aside aria-label="Không gian và thư mục" className="h-fit min-w-0 space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
      <div className="flex items-end gap-1.5">
        <Select label="Không gian" value={space ?? ''} onChange={(event) => onSpace(event.target.value || undefined)}>
          <option value="">Tất cả không gian</option>
          {spaces.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </Select>
        <Button variant="outline" size="icon" type="button" title="Tạo không gian" aria-label="Tạo không gian"
          onClick={() => open({ type: 'space', name: '' })}><Plus aria-hidden="true" className="size-4" /></Button>
        {selectedSpace && <Button variant="ghost" size="icon" type="button" title="Quản lý không gian" aria-label="Quản lý không gian"
          onClick={() => open({ type: 'space', id: selectedSpace.id, name: selectedSpace.name })}><Settings2 aria-hidden="true" className="size-4" /></Button>}
      </div>
      {selectedSpace && (
        <div className="flex items-end gap-1.5">
          <Select label="Thư mục" value={folder ?? ''} onChange={(event) => onFolder(event.target.value || undefined)}>
            <option value="">Tất cả thư mục</option>
            {visibleFolders.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </Select>
          <Button variant="outline" size="icon" type="button" title="Tạo thư mục" aria-label="Tạo thư mục"
            onClick={() => open({ type: 'folder', spaceId: selectedSpace.id, name: '' })}><FolderPlus aria-hidden="true" className="size-4" /></Button>
          {selectedFolder && <Button variant="ghost" size="icon" type="button" title="Quản lý thư mục" aria-label="Quản lý thư mục"
            onClick={() => open({ type: 'folder', id: selectedFolder.id, spaceId: selectedFolder.space_id, name: selectedFolder.name })}><Settings2 aria-hidden="true" className="size-4" /></Button>}
        </div>
      )}
      {!selectedSpace && <p className="hidden items-center gap-1.5 text-xs text-text-muted lg:flex"><Folder aria-hidden="true" className="size-3.5" /> Chọn không gian để xem thư mục.</p>}
      {editor && <Modal isOpen title={`${editor.id ? 'Sửa' : 'Tạo'} ${editor.type === 'space' ? 'không gian' : 'thư mục'}`} maxWidth="sm"
        onClose={() => { if (!busy) setEditor(null); }}>
        <form onSubmit={submit} className="space-y-4">
          <Input label="Tên" value={editor.name} onChange={(event) => setEditor({ ...editor, name: event.target.value })} maxLength={80} required />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>{editor.id && <Button type="button" variant="ghost" className="text-destructive" disabled={busy} onClick={() => setDeleting(editor)}>Xóa</Button>}</div>
            <Button type="submit" disabled={busy || !editor.name.trim()}>{busy ? 'Đang lưu…' : 'Lưu'}</Button>
          </div>
        </form>
      </Modal>}
      {deleting && <ConfirmDialog isOpen isDestructive isLoading={busy} confirmText="Xóa"
        title={deleting.type === 'space' ? 'Xóa không gian?' : 'Xóa thư mục?'}
        description={deleting.type === 'space' ? 'Bạn có thể xóa không gian sau khi đã chuyển hoặc xóa mọi ghi chú bên trong.' : 'Các ghi chú trong thư mục sẽ được đưa về cấp không gian.'}
        onClose={() => { if (!busy) setDeleting(null); }}
        onConfirm={async () => {
          if (!deleting.id) return;
          try {
            await onAction({ type: deleting.type === 'space' ? 'remove-space' : 'remove-folder', id: deleting.id });
            if (deleting.type === 'space') onSpace();
            else onFolder();
            setEditor(null);
            toast.success('Đã xóa.');
          } catch (failure) { setError(failure instanceof Error ? failure.message : 'Không xóa được.'); }
        }} />}
    </aside>
  );
}
