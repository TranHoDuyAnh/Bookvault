export type WorkspaceNoteKind = 'NOTE' | 'IDEA' | 'WORK_LOG' | 'MEETING' | 'KNOWLEDGE' | 'ACHIEVEMENT' | 'PLAN';
export type CareerKind = 'JOB' | 'SKILL' | 'ACHIEVEMENT' | 'SALARY' | 'REVIEW';

export interface WorkspaceSpace {
  id: string;
  name: string;
}

export interface WorkspaceFolder extends WorkspaceSpace {
  space_id: string;
}

export interface WorkspaceNoteDraft {
  title: string;
  body: string;
  space_id: string;
  folder_id: string | null;
  kind: WorkspaceNoteKind;
  tags: string[];
}

export interface WorkspaceNote extends WorkspaceNoteDraft {
  id: string;
  is_pinned: boolean;
  is_archived: boolean;
  updated_at: string;
}

export type WorkspaceNoteSummary = Omit<WorkspaceNote, 'body'> & { snippet: string };

export interface WorkspaceFilters {
  query?: string;
  space?: string;
  folder?: string;
  kind?: WorkspaceNoteKind;
  tag?: string;
  archived?: boolean;
  sort?: 'updated' | 'created' | 'title';
  offset?: number;
  limit?: number;
}

export interface CareerDraft {
  kind: CareerKind;
  title: string;
  organization: string | null;
  start_on: string | null;
  end_on: string | null;
  amount: number | null;
  score: number | null;
  details: string;
}

export interface CareerEntry extends CareerDraft {
  id: string;
  updated_at: string;
}
