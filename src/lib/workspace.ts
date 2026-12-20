import { fold } from './search.ts';
import type { CareerKind, WorkspaceNoteKind } from '../types/workspace.ts';

export const NOTE_KINDS = {
  NOTE: 'Ghi chú', IDEA: 'Ý tưởng', WORK_LOG: 'Nhật ký công việc', MEETING: 'Cuộc họp',
  KNOWLEDGE: 'Kiến thức', ACHIEVEMENT: 'Thành tích', PLAN: 'Kế hoạch',
} satisfies Record<WorkspaceNoteKind, string>;

export const CAREER_KINDS = {
  JOB: 'Hồ sơ công việc', SKILL: 'Kỹ năng', ACHIEVEMENT: 'Thành tích', SALARY: 'Lịch sử lương', REVIEW: 'Đánh giá hiệu suất',
} satisfies Record<CareerKind, string>;

export const NOTE_TEMPLATES = [
  { label: 'Ghi chú nhanh', kind: 'NOTE', body: '## Ghi chú\n\n## Việc tiếp theo\n- [ ] Việc cần làm\n' },
  { label: 'Biên bản cuộc họp', kind: 'MEETING', body: '## Thành phần\n\n## Nội dung và quyết định\n\n## Việc tiếp theo\n- [ ] Việc cần làm\n' },
  { label: 'Báo cáo công việc', kind: 'WORK_LOG', body: '## Kết quả\n\n| Việc | Kết quả |\n| --- | --- |\n| | |\n\n## Vướng mắc\n\n## Kế hoạch tiếp theo\n- [ ] Việc cần làm\n' },
  { label: 'Kế hoạch dự án', kind: 'PLAN', body: '## Mục tiêu\n\n## Các mốc\n- [ ] Mốc cần hoàn thành\n\n## Tiêu chí hoàn thành\n' },
] as const satisfies ReadonlyArray<{ label: string; kind: WorkspaceNoteKind; body: string }>;

export const IMAGE_PROTOCOL = 'workspace-image:';
const UUID = '[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}';
const imagePathPattern = new RegExp(`^${UUID}/${UUID}/${UUID}\\.(png|jpg|webp|gif)$`, 'i');

export function isWorkspaceId(value: string) {
  return new RegExp(`^${UUID}$`, 'i').test(value);
}

export function normalizeWorkspaceTags(input: string) {
  const tags = new Map<string, string>();
  for (const part of input.split(',')) {
    const name = part.trim().replace(/^#+/, '').trim().slice(0, 32);
    const key = fold(name);
    if (key && !tags.has(key)) tags.set(key, name);
  }
  return [...tags.values()];
}

export function workspaceImagePath(uri: string, scope: string): string | null {
  if (!uri.startsWith(IMAGE_PROTOCOL)) return null;
  const path = uri.slice(IMAGE_PROTOCOL.length);
  return imagePathPattern.test(path) && path.startsWith(`${scope}/`) ? path : null;
}

export function workspaceImagePaths(body: string, scope: string): string[] {
  const paths = new Set<string>();
  for (const match of body.matchAll(/workspace-image:[\w./-]+/g)) {
    const path = workspaceImagePath(match[0], scope);
    if (path) paths.add(path);
  }
  return [...paths];
}

export function workspaceImageSource(uri: string, scope: string) {
  if (workspaceImagePath(uri, scope)) return uri;
  if (!/^https:\/\//i.test(uri)) return '';
  try {
    const url = new URL(uri);
    return url.username || url.password ? '' : url.href;
  } catch {
    return '';
  }
}

export function workspaceSnippet(body: string) {
  return body.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/(?:^|\s)[#>*-]+\s/g, ' ').replace(/\s+/g, ' ').trim();
}

export const WORKSPACE_IMAGE_TYPES = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
} as const;
export const WORKSPACE_IMAGE_SIZE = 8 * 1024 * 1024;
