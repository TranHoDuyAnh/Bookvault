import { createClient } from '@/lib/supabase/client';
import { workspaceImagePaths } from '@/lib/workspace';
import type {
  CareerDraft, CareerEntry, WorkspaceFilters, WorkspaceFolder, WorkspaceNote, WorkspaceNoteDraft,
  WorkspaceNoteSummary, WorkspaceSpace,
} from '@/types/workspace';

const IMAGE_BUCKET = 'workspace-images';
const NOTE_FIELDS = 'id,space_id,folder_id,title,body,kind,tags,is_pinned,is_archived,updated_at';
const CAREER_FIELDS = 'id,kind,title,organization,start_on,end_on,amount,score,details,updated_at';

function workspaceError(error: { code?: string; message: string }) {
  if (['42P01', '42883', 'PGRST202', 'PGRST205'].includes(error.code ?? '')) {
    return new Error('Để bật Không gian cá nhân, hãy chạy SQL trong db/15-workspace.md trên Supabase.');
  }
  if (error.code === '23505') return new Error('Tên này đã có trong cùng không gian.');
  if (error.code === '23503') return new Error('Hãy chuyển hoặc xóa các ghi chú trong không gian trước. Nếu đang lưu ghi chú, hãy kiểm tra lại không gian và thư mục.');
  return new Error(error.message);
}

async function readRows<T>(table: string, columns: string, userId: string, kind?: string): Promise<T[]> {
  const client = createClient();
  const rows: T[] = [];
  const pageSize = 200;
  while (true) {
    let query = client.from(table).select(columns).eq('user_id', userId).order('id');
    if (kind) query = query.eq('kind', kind);
    const { data, error } = await query.range(rows.length, rows.length + pageSize - 1);
    if (error) throw workspaceError(error);
    rows.push(...data as T[]);
    if (data.length < pageSize) return rows;
  }
}

export async function getWorkspaceCatalog(userId: string) {
  const { error } = await createClient().rpc('workspace_seed_spaces');
  if (error) throw workspaceError(error);
  const [spaces, folders] = await Promise.all([
    readRows<WorkspaceSpace>('workspace_spaces', 'id,name', userId),
    readRows<WorkspaceFolder>('workspace_folders', 'id,name,space_id', userId),
  ]);
  return { spaces: spaces.sort((a, b) => a.name.localeCompare(b.name, 'vi')), folders: folders.sort((a, b) => a.name.localeCompare(b.name, 'vi')) };
}

export async function findWorkspaceNotes(draft: WorkspaceFilters): Promise<WorkspaceNoteSummary[]> {
  const { data, error } = await createClient().rpc('workspace_find_notes', {
    p_query: draft.query ?? '', p_space: draft.space ?? null, p_folder: draft.folder ?? null,
    p_kind: draft.kind ?? null, p_tag: draft.tag?.trim() || null, p_archived: draft.archived ?? false,
    p_sort: draft.sort ?? 'updated', p_offset: draft.offset ?? 0, p_limit: draft.limit ?? 31,
  });
  if (error) throw workspaceError(error);
  return data as WorkspaceNoteSummary[];
}

export async function getWorkspaceNote(userId: string, id: string): Promise<WorkspaceNote | null> {
  const { data, error } = await createClient().from('workspace_notes').select(NOTE_FIELDS).eq('user_id', userId).eq('id', id).maybeSingle();
  if (error) throw workspaceError(error);
  return data as WorkspaceNote | null;
}

export async function getCareerEntries(userId: string, kind: CareerEntry['kind']) {
  const rows = await readRows<CareerEntry>('workspace_career', CAREER_FIELDS, userId, kind);
  return rows.sort((a, b) => (b.start_on ?? '').localeCompare(a.start_on ?? '') || b.updated_at.localeCompare(a.updated_at));
}

type Versioned = { id: string; updated_at: string };
export type WorkspaceAction =
  | { type: 'save-space'; id?: string; name: string }
  | { type: 'save-folder'; id?: string; spaceId: string; name: string }
  | { type: 'remove-space' | 'remove-folder'; id: string }
  | { type: 'create-note'; id: string; draft: WorkspaceNoteDraft }
  | { type: 'update-note'; note: Versioned; changes: Partial<WorkspaceNoteDraft & Pick<WorkspaceNote, 'is_pinned' | 'is_archived'>> }
  | { type: 'remove-note'; note: WorkspaceNote }
  | { type: 'save-career'; entry?: Versioned; draft: CareerDraft }
  | { type: 'remove-career'; entry: Versioned };

async function writeRow(userId: string, table: string, body: object, id?: string, version?: string) {
  const relation = createClient().from(table);
  const write = id
    ? relation.update(body as never).eq('user_id', userId).eq('id', id)
    : relation.insert({ ...body, user_id: userId } as never);
  if (version) write.eq('updated_at', version);
  const { data, error } = await write.select('id').maybeSingle();
  if (error) throw workspaceError(error);
  if (!data) throw new Error('Mục này vừa thay đổi. Hãy mở lại rồi thử lại.');
}

async function removeRow(userId: string, table: string, id: string, version?: string) {
  const write = createClient().from(table).delete().eq('user_id', userId).eq('id', id);
  if (version) write.eq('updated_at', version);
  const { data, error } = await write.select('id').maybeSingle();
  if (error) throw workspaceError(error);
  if (!data) throw new Error('Mục này vừa thay đổi. Hãy mở lại rồi thử lại.');
}

export async function runWorkspaceAction(userId: string, action: WorkspaceAction) {
  switch (action.type) {
    case 'save-space': return writeRow(userId, 'workspace_spaces', { name: action.name }, action.id);
    case 'save-folder': return writeRow(userId, 'workspace_folders', { space_id: action.spaceId, name: action.name }, action.id);
    case 'remove-space': return removeRow(userId, 'workspace_spaces', action.id);
    case 'remove-folder': return removeRow(userId, 'workspace_folders', action.id);
    case 'create-note': return writeRow(userId, 'workspace_notes', { ...action.draft, id: action.id });
    case 'update-note': return writeRow(userId, 'workspace_notes', action.changes, action.note.id, action.note.updated_at);
    case 'remove-note': {
      await removeRow(userId, 'workspace_notes', action.note.id, action.note.updated_at);
      return removeWorkspaceImages(workspaceImagePaths(action.note.body, `${userId}/${action.note.id}`)).catch(() => false);
    }
    case 'save-career': return writeRow(userId, 'workspace_career', action.draft, action.entry?.id, action.entry?.updated_at);
    case 'remove-career': return removeRow(userId, 'workspace_career', action.entry.id, action.entry.updated_at);
  }
}

export async function uploadWorkspaceImage(path: string, file: File) {
  const { error } = await createClient().storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
}

export async function removeWorkspaceImages(paths: string[]) {
  if (!paths.length) return true;
  const { error } = await createClient().storage.from(IMAGE_BUCKET).remove(paths);
  return !error;
}

export async function getWorkspaceImageUrl(path: string) {
  const { data, error } = await createClient().storage.from(IMAGE_BUCKET).createSignedUrl(path, 300);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}
