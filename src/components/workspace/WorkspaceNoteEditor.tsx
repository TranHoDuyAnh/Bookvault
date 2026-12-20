'use client';

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import { Archive, Code2, Eye, Heading2, ImagePlus, ListChecks, Pencil, Pin, Table2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { IMAGE_PROTOCOL, NOTE_KINDS, NOTE_TEMPLATES, normalizeWorkspaceTags, WORKSPACE_IMAGE_SIZE, WORKSPACE_IMAGE_TYPES, workspaceImagePaths } from '@/lib/workspace';
import { removeWorkspaceImages, uploadWorkspaceImage, type WorkspaceAction } from '@/services/workspace';
import type { WorkspaceFolder, WorkspaceNote, WorkspaceNoteKind, WorkspaceSpace } from '@/types/workspace';

const MarkdownPreview = dynamic(() => import('./WorkspaceMarkdown').then((module) => module.WorkspaceMarkdown), {
  loading: () => <p role="status" className="text-sm text-text-muted">Đang tải bản xem trước…</p>,
});

const INSERTIONS = [
  { label: 'Chèn tiêu đề', icon: Heading2, text: '## Tiêu đề', select: 'Tiêu đề' },
  { label: 'Checklist', icon: ListChecks, text: '- [ ] Việc cần làm', select: 'Việc cần làm' },
  { label: 'Bảng', icon: Table2, text: '| Cột 1 | Cột 2 |\n| --- | --- |\n| | |' },
  { label: 'Khối code', icon: Code2, text: '```\ncode\n```', select: 'code' },
];

type Props = {
  id: string;
  userId: string;
  note?: WorkspaceNote;
  initialSpace?: string;
  initialFolder?: string;
  spaces: WorkspaceSpace[];
  folders: WorkspaceFolder[];
  busy: boolean;
  onAction: (action: WorkspaceAction) => Promise<void | boolean>;
  onClose: () => void;
};

export function WorkspaceNoteEditor({ id, userId, note, initialSpace, initialFolder, spaces, folders, busy, onAction, onClose }: Props) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [space, setSpace] = useState(note?.space_id ?? initialSpace ?? spaces[0]?.id ?? '');
  const [folder, setFolder] = useState(note?.folder_id ?? initialFolder ?? '');
  const [kind, setKind] = useState<WorkspaceNoteKind>(note?.kind ?? 'NOTE');
  const [tagText, setTagText] = useState(note?.tags.join(', ') ?? '');
  const [mode, setMode] = useState(note ? 'preview' : 'write');
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState<'delete' | 'discard' | null>(null);
  const [error, setError] = useState('');
  const [savedNote] = useState(note);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploaded = useRef<string[]>([]);
  const saveAttempted = useRef(false);
  const scope = `${userId}/${id}`;
  const pending = busy || uploading;
  const selectedFolder = folders.find((entry) => entry.space_id === space && entry.id === folder)?.id ?? '';
  const tags = normalizeWorkspaceTags(tagText);
  const dirty = title !== (savedNote?.title ?? '') || body !== (savedNote?.body ?? '') || tagText !== (savedNote?.tags.join(', ') ?? '')
    || kind !== (savedNote?.kind ?? 'NOTE') || (!!savedNote && (space !== savedNote.space_id || (selectedFolder || null) !== savedNote.folder_id));

  function insertMarkdown(markdown: string, placeholder?: string) {
    const node = textarea.current;
    const start = node?.selectionStart ?? body.length;
    const end = node?.selectionEnd ?? start;
    const before = body.slice(0, start);
    const after = body.slice(end);
    const insertion = `${before && !before.endsWith('\n') ? '\n' : ''}${markdown}\n`;
    const next = before + insertion + after;
    if (next.length > 120_000) { setError('Nội dung tối đa 120.000 ký tự.'); return; }
    setBody(next);
    requestAnimationFrame(() => {
      node?.focus();
      const offset = placeholder ? insertion.indexOf(placeholder) : -1;
      const caret = offset === -1 ? start + insertion.length : start + offset;
      node?.setSelectionRange(caret, caret + (offset === -1 ? 0 : placeholder?.length ?? 0));
    });
  }

  async function addImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || pending) return;
    const ext = WORKSPACE_IMAGE_TYPES[file.type as keyof typeof WORKSPACE_IMAGE_TYPES];
    if (!ext || !file.size || file.size > WORKSPACE_IMAGE_SIZE) {
      setError('Chọn ảnh PNG, JPEG, WebP hoặc GIF tối đa 8 MB.');
      return;
    }
    setUploading(true);
    setError('');
    const path = `${scope}/${crypto.randomUUID()}.${ext}`;
    try {
      await uploadWorkspaceImage(path, file);
      uploaded.current.push(path);
      insertMarkdown(`![Ảnh ghi chú](${IMAGE_PROTOCOL}${path})`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không tải được ảnh.');
    } finally {
      setUploading(false);
    }
  }

  function cleanup(paths: string[]) {
    if (paths.length) void removeWorkspaceImages(paths).then((ok) => {
      if (!ok) toast.warning('Có ảnh không xóa được khỏi bộ nhớ.');
    }).catch(() => toast.warning('Có ảnh không xóa được khỏi bộ nhớ.'));
  }

  function discard() {
    if (!saveAttempted.current) cleanup(uploaded.current);
    onClose();
  }

  function requestClose() {
    if (pending) return;
    if (dirty) setConfirm('discard');
    else discard();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !title.trim() || !space) return;
    if (tags.length > 20) { setError('Mỗi ghi chú hỗ trợ tối đa 20 tag.'); return; }
    setError('');
    const draft = { title: title.trim(), body, space_id: space, folder_id: selectedFolder || null, kind, tags };
    const ownedImages = new Set(workspaceImagePaths(body, scope));
    saveAttempted.current = true;
    try {
      await onAction(savedNote ? { type: 'update-note', note: savedNote, changes: draft } : { type: 'create-note', id, draft });
      const previous = savedNote ? workspaceImagePaths(savedNote.body, scope) : [];
      cleanup([...new Set([...uploaded.current, ...previous])].filter((path) => !ownedImages.has(path)));
      toast.success('Đã lưu ghi chú.');
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được ghi chú.');
    }
  }

  async function quickAction(changes: Partial<Pick<WorkspaceNote, 'is_pinned' | 'is_archived'>>) {
    if (!savedNote || dirty || pending) return;
    setError('');
    try {
      await onAction({ type: 'update-note', note: savedNote, changes });
      toast.success(changes.is_archived === true ? 'Đã lưu trữ ghi chú.' : changes.is_archived === false ? 'Đã khôi phục ghi chú.' : changes.is_pinned ? 'Đã ghim ghi chú.' : 'Đã bỏ ghim.');
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không cập nhật được ghi chú.');
    }
  }

  return (
    <>
      <Modal isOpen title={note ? 'Chi tiết ghi chú' : 'Thêm ghi chú'} onClose={requestClose} maxWidth="3xl">
        <form onSubmit={submit} className="space-y-4">
          <fieldset disabled={pending} className="min-w-0 space-y-3">
            <Input label="Tiêu đề" placeholder="Tên ghi chú" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required />
            <div className="grid gap-2 sm:grid-cols-3">
              <Select label="Không gian" value={space} onChange={(event) => { setSpace(event.target.value); setFolder(''); }} required>
                <option value="" disabled>Chọn không gian</option>
                {spaces.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
              </Select>
              <Select label="Thư mục" value={selectedFolder} onChange={(event) => setFolder(event.target.value)}>
                <option value="">Không có thư mục</option>
                {folders.filter((entry) => entry.space_id === space).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
              </Select>
              <Select label="Loại ghi chú" value={kind} onChange={(event) => setKind(event.target.value as WorkspaceNoteKind)}>
                {Object.entries(NOTE_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </div>
            <Input label="Tag" value={tagText} onChange={(event) => setTagText(event.target.value)} maxLength={700} placeholder="Ví dụ học tập, frontend" />
            <div className="flex flex-wrap gap-1.5 border-b border-border pb-2">
              <Button type="button" size="sm" variant={mode === 'write' ? 'secondary' : 'ghost'} aria-pressed={mode === 'write'} onClick={() => setMode('write')}>
                <Pencil aria-hidden="true" className="size-4" /> Viết
              </Button>
              <Button type="button" size="sm" variant={mode === 'preview' ? 'secondary' : 'ghost'} aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}>
                <Eye aria-hidden="true" className="size-4" /> Xem trước
              </Button>
              {!note && !body.trim() && (
                <div className="min-w-0 flex-1 sm:max-w-52">
                  <Select aria-label="Dùng mẫu" value="" onChange={(event) => {
                    const template = NOTE_TEMPLATES[Number(event.target.value)];
                    if (event.target.value && template) { setBody(template.body); setKind(template.kind); setMode('write'); }
                  }}>
                    <option value="">Dùng mẫu</option>
                    {NOTE_TEMPLATES.map((template, index) => <option key={template.label} value={index}>{template.label}</option>)}
                  </Select>
                </div>
              )}
            </div>
            {mode === 'write' ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1" role="group" aria-label="Định dạng Markdown">
                  {INSERTIONS.map(({ label, icon: Icon, text, select }) => (
                    <Button key={label} title={label} aria-label={label} variant="outline" size="icon" type="button" onClick={() => insertMarkdown(text, select)}>
                      <Icon aria-hidden="true" className="size-4" />
                    </Button>
                  ))}
                  <Button variant="outline" size="sm" type="button" onClick={() => fileInput.current?.click()}>
                    <ImagePlus aria-hidden="true" className="size-4" /> {uploading ? 'Đang tải ảnh…' : 'Thêm ảnh'}
                  </Button>
                  <input ref={fileInput} type="file" hidden accept={Object.keys(WORKSPACE_IMAGE_TYPES).join(',')} onChange={(event) => void addImage(event)} />
                </div>
                <Textarea ref={textarea} label="Nội dung Markdown" value={body} onChange={(event) => setBody(event.target.value)}
                  placeholder="Viết Markdown ở đây…" maxLength={120_000} rows={10} className="min-h-48 resize-y font-mono" />
              </div>
            ) : (
              <section aria-label="Bản xem trước" className="min-h-40 min-w-0 rounded-xl border border-border bg-card p-3 sm:p-4">
                {body.trim() ? <MarkdownPreview body={body} scope={scope} /> : <p className="text-sm text-text-muted">Ghi chú chưa có nội dung.</p>}
              </section>
            )}
          </fieldset>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3">
            <div className="flex flex-wrap gap-1">
              {note && (
                <>
                  <Button type="button" size="sm" variant="ghost" disabled={pending || dirty} onClick={() => void quickAction({ is_pinned: !note.is_pinned })}>
                    <Pin aria-hidden="true" className="size-4" /> {note.is_pinned ? 'Bỏ ghim' : 'Ghim'}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" disabled={pending || dirty} onClick={() => void quickAction({ is_archived: !note.is_archived })}>
                    <Archive aria-hidden="true" className="size-4" /> {note.is_archived ? 'Khôi phục' : 'Lưu trữ'}
                  </Button>
                  <Button type="button" size="icon" variant="ghost" aria-label="Xóa ghi chú" disabled={pending} onClick={() => setConfirm('delete')}>
                    <Trash2 aria-hidden="true" className="size-4 text-destructive" />
                  </Button>
                </>
              )}
            </div>
            <Button type="submit" disabled={pending || !title.trim() || !space}>{busy ? 'Đang lưu…' : 'Lưu ghi chú'}</Button>
          </div>
        </form>
      </Modal>
      {confirm && <ConfirmDialog isOpen title={confirm === 'delete' ? 'Xóa ghi chú?' : 'Bỏ bản chỉnh sửa?'}
        description={confirm === 'delete' ? 'Ghi chú và ảnh đính kèm của ghi chú sẽ bị xóa.' : 'Thay đổi chưa lưu sẽ bị bỏ.'}
        confirmText={confirm === 'delete' ? 'Xóa ghi chú' : 'Bỏ thay đổi'} isDestructive isLoading={pending}
        onClose={() => { if (!pending) setConfirm(null); }}
        onConfirm={async () => {
          if (confirm === 'discard') { discard(); return; }
          if (!savedNote) return;
          try {
            const removed = await onAction({ type: 'remove-note', note: savedNote });
            cleanup(uploaded.current);
            if (removed === false) toast.warning('Đã xóa ghi chú. Có ảnh chưa xóa được khỏi bộ nhớ.');
            else toast.success('Đã xóa ghi chú.');
            onClose();
          } catch (failure) { setError(failure instanceof Error ? failure.message : 'Không xóa được ghi chú.'); }
        }} />}
    </>
  );
}
