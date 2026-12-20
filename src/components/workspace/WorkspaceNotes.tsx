'use client';

import { useDeferredValue, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Archive, ChevronDown, FileText, Pin, Plus, Search } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { QuickEntry } from '@/components/layout/QuickEntry';
import { useWorkspaceCatalog, useWorkspaceMutation, useWorkspaceNote, useWorkspaceNotes } from '@/hooks/useWorkspace';
import { calendarDateLabel, vietnamDateKey } from '@/lib/vietnamCalendar';
import { isWorkspaceId, NOTE_KINDS, workspaceSnippet } from '@/lib/workspace';
import type { WorkspaceFilters, WorkspaceFolder, WorkspaceNoteKind, WorkspaceSpace } from '@/types/workspace';
import { Modal } from '@/components/ui/Modal';
import { WorkspaceCatalog } from './WorkspaceCatalog';
import { WorkspaceNoteEditor } from './WorkspaceNoteEditor';

const PAGE_SIZE = 30;

function OpenedWorkspaceNote({ userId, id, spaces, folders, onClose }: {
  userId: string; id: string; spaces: WorkspaceSpace[]; folders: WorkspaceFolder[]; onClose: () => void;
}) {
  const note = useWorkspaceNote(userId, id);
  const mutation = useWorkspaceMutation(userId);
  if (note.data) return <WorkspaceNoteEditor id={id} userId={userId} note={note.data} spaces={spaces} folders={folders}
    busy={mutation.isPending} onAction={mutation.mutateAsync} onClose={onClose} />;
  return (
    <Modal isOpen title="Ghi chú" onClose={onClose} maxWidth="md">
      {note.isError ? <ErrorState title="Không mở được ghi chú" description={note.error.message} onRetry={() => void note.refetch()} />
        : note.isPending ? <Skeleton className="h-24 rounded-xl" />
        : <p className="text-sm text-text-muted">Ghi chú không còn khả dụng.</p>}
    </Modal>
  );
}

export function WorkspaceNotes({ userId, onOpenNotes }: { userId: string; onOpenNotes: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const catalog = useWorkspaceCatalog(userId);
  const mutation = useWorkspaceMutation(userId);
  const [filter, setFilter] = useState<WorkspaceFilters>({});
  const [draft, setDraft] = useState<string | null>(null);
  const deferred = useDeferredValue(filter);
  const spaces = catalog.data?.spaces ?? [];
  const folders = catalog.data?.folders ?? [];
  const notes = useWorkspaceNotes({ ...deferred, limit: PAGE_SIZE + 1 }, catalog.isSuccess);
  const spaceNames = new Map(spaces.map(({ id, name }) => [id, name]));
  const folderNames = new Map(folders.map(({ id, name }) => [id, name]));
  const noteId = params.get('note');
  const currentPage = Math.floor((filter.offset ?? 0) / PAGE_SIZE);
  const openNew = () => { onOpenNotes(); setDraft(crypto.randomUUID()); };
  const closeNote = () => router.replace('/app/workspace', { scroll: false });

  function changeFilter(changes: WorkspaceFilters) { setFilter((current) => ({ ...current, offset: 0, ...changes })); }

  if (catalog.isError) return <ErrorState title="Không tải được không gian" description={catalog.error.message} onRetry={() => void catalog.refetch()} />;
  if (catalog.isPending) return <Skeleton className="h-48 rounded-2xl" />;

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      {!!spaces.length && <QuickEntry entry="workspace-note" open={openNew} />}
      <WorkspaceCatalog spaces={spaces} folders={folders} space={filter.space} folder={filter.folder}
        onSpace={(space) => changeFilter({ space, folder: undefined })} onFolder={(folder) => changeFilter({ folder })}
        busy={mutation.isPending} onAction={mutation.mutateAsync} />

      <section className="min-w-0 space-y-3" aria-label="Danh sách ghi chú">
        <div className="flex flex-wrap gap-2">
          <div className="min-w-44 flex-1">
            <Input aria-label="Tìm ghi chú" value={filter.query ?? ''} maxLength={160} placeholder="Tìm tiêu đề, nội dung hoặc tag…"
              leftIcon={<Search aria-hidden="true" className="size-4" />} onChange={(event) => changeFilter({ query: event.target.value })} />
          </div>
          <Button size="sm" type="button" onClick={openNew} disabled={!spaces.length}><Plus aria-hidden="true" className="size-4" /> Thêm ghi chú</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant={filter.archived ? 'secondary' : 'outline'} aria-pressed={!!filter.archived}
            onClick={() => changeFilter({ archived: !filter.archived })}><Archive aria-hidden="true" className="size-4" /> Lưu trữ</Button>
          <details className="group min-w-0 flex-1">
            <summary className="flex w-fit min-h-10 cursor-pointer list-none items-center gap-1 rounded-lg px-2 text-sm text-text-secondary hover:bg-accent [&::-webkit-details-marker]:hidden">
              Lọc và sắp xếp <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
            </summary>
            <div className="grid min-w-0 gap-2 py-2 sm:grid-cols-3">
              <Select label="Loại ghi chú" value={filter.kind ?? ''} onChange={(event) => changeFilter({ kind: (event.target.value || undefined) as WorkspaceNoteKind | undefined })}>
                <option value="">Tất cả loại</option>
                {Object.entries(NOTE_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
              <Input label="Tag" value={filter.tag ?? ''} maxLength={32} placeholder="Lọc theo tag" onChange={(event) => changeFilter({ tag: event.target.value || undefined })} />
              <Select label="Sắp xếp" value={filter.sort ?? 'updated'} onChange={(event) => changeFilter({ sort: event.target.value as WorkspaceFilters['sort'] })}>
                <option value="updated">Mới cập nhật</option><option value="created">Mới tạo</option><option value="title">Theo tên</option>
              </Select>
            </div>
          </details>
          {filter.tag && <Button size="sm" variant="ghost" onClick={() => changeFilter({ tag: undefined })}>Bỏ lọc tag</Button>}
        </div>

        {notes.isError ? <ErrorState title="Không tải được ghi chú" description={notes.error.message} onRetry={() => void notes.refetch()} />
          : notes.isPending ? <Skeleton className="h-36 rounded-2xl" />
          : notes.data?.length ? (
            <ul className="grid gap-2">
              {notes.data.slice(0, PAGE_SIZE).map((note) => (
                <li key={note.id} className="min-w-0 space-y-2 rounded-2xl border border-border bg-card p-3 sm:px-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h2 className="min-w-0 font-semibold">
                      <button type="button" onClick={() => router.push(`/app/workspace?note=${note.id}`, { scroll: false })}
                        className="inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1.5 rounded text-left hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
                        {note.is_pinned && <Pin aria-label="Đã ghim" className="size-3.5 shrink-0 text-primary" />}<span className="wrap-break-word">{note.title}</span>
                      </button>
                    </h2>
                    <time dateTime={note.updated_at} className="text-xs tabular-nums text-text-muted">{calendarDateLabel(vietnamDateKey(new Date(note.updated_at)))}</time>
                  </div>
                  {workspaceSnippet(note.snippet) && <p className="line-clamp-2 wrap-break-word text-sm text-text-secondary">{workspaceSnippet(note.snippet)}</p>}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                    <Badge variant="secondary">{NOTE_KINDS[note.kind]}</Badge>
                    <span className="wrap-break-word">{[spaceNames.get(note.space_id), note.folder_id && folderNames.get(note.folder_id)].filter(Boolean).join(' / ')}</span>
                    {note.tags.map((tag) => <Button key={tag} size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => changeFilter({ tag })}>#{tag}</Button>)}
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={<FileText aria-hidden="true" className="size-6" />}
            title={filter.query || filter.tag || filter.kind ? 'Không tìm thấy ghi chú' : 'Chưa có ghi chú'}
            description={!spaces.length ? 'Tạo một không gian để bắt đầu.' : filter.archived ? 'Ghi chú đã lưu trữ sẽ xuất hiện ở đây.' : 'Thêm ghi chú mới hoặc đổi bộ lọc.'} />}

        {(currentPage > 0 || (notes.data?.length ?? 0) > PAGE_SIZE) && (
          <div className="flex items-center justify-end gap-2">
            <Button type="button" size="sm" variant="outline" disabled={!currentPage} onClick={() => changeFilter({ offset: (currentPage - 1) * PAGE_SIZE })}>Trang trước</Button>
            <span className="text-xs text-text-muted">Trang {currentPage + 1}</span>
            <Button type="button" size="sm" variant="outline" disabled={(notes.data?.length ?? 0) <= PAGE_SIZE}
              onClick={() => changeFilter({ offset: (currentPage + 1) * PAGE_SIZE })}>Trang sau</Button>
          </div>
        )}
      </section>

      {draft ? <WorkspaceNoteEditor key={draft} id={draft} userId={userId} initialSpace={filter.space} initialFolder={filter.folder}
        spaces={spaces} folders={folders} busy={mutation.isPending} onAction={mutation.mutateAsync} onClose={() => setDraft(null)} />
        : noteId && isWorkspaceId(noteId) && <OpenedWorkspaceNote key={noteId} id={noteId} userId={userId}
          spaces={spaces} folders={folders} onClose={closeNote} />}
    </div>
  );
}
