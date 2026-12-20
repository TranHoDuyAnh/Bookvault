'use client';

import { useState, type FormEvent } from 'react';
import { BriefcaseBusiness, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { useWorkspaceCareer, useWorkspaceMutation } from '@/hooks/useWorkspace';
import { formatMoney, isMoneyDate, parseMoneyAmount } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import { CAREER_KINDS } from '@/lib/workspace';
import type { CareerDraft, CareerEntry, CareerKind } from '@/types/workspace';

const TITLE_LABELS: Record<CareerKind, string> = {
  JOB: 'Vị trí công việc', SKILL: 'Tên kỹ năng', ACHIEVEMENT: 'Tên thành tích', SALARY: 'Tên mốc lương', REVIEW: 'Tên kỳ đánh giá',
};
const SKILL_LEVELS = ['Cơ bản', 'Đang phát triển', 'Thành thạo', 'Nâng cao', 'Chuyên sâu'];

function CareerEditor({ kind, entry, busy, onClose, onSave }: {
  kind: CareerKind;
  entry?: CareerEntry;
  busy: boolean;
  onClose: () => void;
  onSave: (draft: CareerDraft) => Promise<void>;
}) {
  const [error, setError] = useState('');
  const salary = kind === 'SALARY';
  const period = kind === 'JOB' || kind === 'REVIEW';
  const scored = kind === 'SKILL' || kind === 'REVIEW';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const start = String(form.get('start') ?? '');
    const end = String(form.get('end') ?? '');
    const score = String(form.get('score') ?? '');
    const amount = salary ? parseMoneyAmount(String(form.get('amount') ?? '')) : null;
    if (!title) { setError('Nhập tên mục.'); return; }
    if ((start && !isMoneyDate(start)) || (end && (!isMoneyDate(end) || !start || end < start))) {
      setError('Kiểm tra ngày bắt đầu và ngày kết thúc.');
      return;
    }
    if (salary && (!start || amount === null)) { setError('Nhập ngày áp dụng và số tiền lương theo tháng.'); return; }
    setError('');
    try {
      await onSave({
        kind, title, organization: String(form.get('organization') ?? '').trim() || null,
        start_on: start || null, end_on: end || null, amount, score: score ? Number(score) : null,
        details: String(form.get('details') ?? '').trim(),
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được mục sự nghiệp.');
    }
  }

  return (
    <Modal isOpen title={entry ? `Sửa · ${CAREER_KINDS[kind]}` : `Thêm · ${CAREER_KINDS[kind]}`} onClose={() => { if (!busy) onClose(); }} maxWidth="lg">
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          <Input name="title" label={TITLE_LABELS[kind]} defaultValue={entry?.title} required maxLength={160} />
          {kind !== 'SKILL' && <Input name="organization" label={kind === 'JOB' || salary ? 'Công ty' : 'Tổ chức'} defaultValue={entry?.organization ?? ''} maxLength={160} />}
          <div className="grid gap-3 sm:grid-cols-2">
            {kind !== 'SKILL' && <Input name="start" type="date" label={salary ? 'Ngày áp dụng' : period ? 'Ngày bắt đầu' : 'Ngày đạt được'}
              defaultValue={entry?.start_on ?? ''} min="1900-01-01" max="9999-12-31" required={salary} />}
            {period && <Input name="end" type="date" label="Ngày kết thúc" defaultValue={entry?.end_on ?? ''} min="1900-01-01" max="9999-12-31" />}
            {salary && <Input name="amount" label="Lương tháng (₫)" inputMode="numeric" defaultValue={entry?.amount?.toString() ?? ''} maxLength={18} required />}
            {scored && <Select name="score" label={kind === 'SKILL' ? 'Mức độ' : 'Điểm đánh giá'} defaultValue={entry?.score ?? ''}>
              <option value="">Chưa đặt</option>
              {SKILL_LEVELS.map((label, index) => <option key={label} value={index + 1}>{kind === 'SKILL' ? label : `${index + 1}/5`}</option>)}
            </Select>}
          </div>
          <Textarea name="details" label={kind === 'REVIEW' ? 'Nhận xét và kế hoạch cải thiện' : 'Ghi chú'} defaultValue={entry?.details} rows={4} maxLength={12_000} />
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Hủy</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function WorkspaceCareer({ userId }: { userId: string }) {
  const [kind, setKind] = useState<CareerKind>('JOB');
  const [editor, setEditor] = useState<{ entry?: CareerEntry } | null>(null);
  const [deleting, setDeleting] = useState<CareerEntry | null>(null);
  const entries = useWorkspaceCareer(userId, kind);
  const mutation = useWorkspaceMutation(userId);
  const add = () => setEditor({});

  return (
    <section aria-label="Hồ sơ sự nghiệp" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Nhóm hồ sơ" className="flex flex-wrap gap-1.5">
          {(Object.keys(CAREER_KINDS) as CareerKind[]).map((value) => (
            <Button key={value} type="button" size="sm" variant={kind === value ? 'secondary' : 'ghost'} aria-pressed={kind === value} onClick={() => setKind(value)}>
              {CAREER_KINDS[value]}
            </Button>
          ))}
        </div>
        <Button size="sm" type="button" onClick={add} disabled={!entries.isSuccess}><Plus aria-hidden="true" className="size-4" /> Thêm mục</Button>
      </div>
      {entries.isError ? <ErrorState title="Không tải được hồ sơ" description={entries.error.message} onRetry={() => void entries.refetch()} />
        : entries.isPending ? <Skeleton className="h-28 rounded-2xl" />
        : entries.data.length === 0 ? <EmptyState icon={<BriefcaseBusiness aria-hidden="true" className="size-6" />}
          title="Chưa có mục nào" description={CAREER_KINDS[kind]} />
        : <ul className="grid gap-2">{entries.data.map((entry) => (
          <li key={entry.id} className="flex min-w-0 items-start justify-between gap-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
            <div className="min-w-0 space-y-1">
              <h2 className="wrap-break-word text-sm font-bold">{entry.title}</h2>
              <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums text-text-secondary">
                {entry.organization && <span>{entry.organization}</span>}
                {entry.start_on && <span>{calendarDateLabel(entry.start_on)}{entry.end_on && ` → ${calendarDateLabel(entry.end_on)}`}</span>}
                {entry.score && <span>{entry.kind === 'SKILL' ? SKILL_LEVELS[entry.score - 1] : `${entry.score}/5`}</span>}
                {entry.amount && <strong className="text-foreground">{formatMoney(entry.amount)}/tháng</strong>}
              </p>
              {entry.details && <p className="whitespace-pre-wrap wrap-break-word text-sm text-text-secondary">{entry.details}</p>}
            </div>
            <div className="flex shrink-0 gap-0.5">
              <Button aria-label={`Sửa ${entry.title}`} variant="ghost" size="icon" onClick={() => setEditor({ entry })}><Pencil aria-hidden="true" className="size-4" /></Button>
              <Button aria-label={`Xóa ${entry.title}`} variant="ghost" size="icon" onClick={() => setDeleting(entry)}><Trash2 aria-hidden="true" className="size-4 text-destructive" /></Button>
            </div>
          </li>
        ))}</ul>}
      {editor && <CareerEditor kind={kind} entry={editor.entry} busy={mutation.isPending} onClose={() => setEditor(null)}
        onSave={async (draft) => {
          await mutation.mutateAsync({ type: 'save-career', entry: editor.entry, draft });
          setEditor(null);
          toast.success('Đã lưu mục sự nghiệp.');
        }} />}
      {deleting && <ConfirmDialog isOpen isDestructive title="Xóa mục sự nghiệp?" description={deleting.title} confirmText="Xóa"
        isLoading={mutation.isPending} onClose={() => { if (!mutation.isPending) setDeleting(null); }}
        onConfirm={async () => {
          try {
            await mutation.mutateAsync({ type: 'remove-career', entry: deleting });
            toast.success('Đã xóa mục.');
          } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Không xóa được mục.'); }
        }} />}
    </section>
  );
}
