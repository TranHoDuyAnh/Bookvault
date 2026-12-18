'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { rhythmDateLabel } from '@/lib/rhythm';
import type { RhythmHabit, RhythmLog, RhythmLogStatus } from '@/types/database';

export function RhythmLogModal({
  habit, date, log, busy, onClose, onSave,
}: {
  habit: RhythmHabit;
  date: string;
  log?: RhythmLog;
  busy: boolean;
  onClose: () => void;
  onSave: (status: RhythmLogStatus | null, note?: string | null) => Promise<void>;
}) {
  const [status, setStatus] = useState<RhythmLogStatus | ''>(log?.status ?? '');
  const [note, setNote] = useState(log?.note ?? '');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!busy && status) void onSave(status, note.trim() || null);
  };

  return (
    <Modal isOpen onClose={onClose} title={habit.title} description={rhythmDateLabel(date)} maxWidth="sm">
      <form onSubmit={submit} className="space-y-3">
        <Select label="Ghi nhận" value={status} onChange={(event) => setStatus(event.target.value as RhythmLogStatus)}>
          <option value="" disabled>Chọn trạng thái</option>
          <option value="DONE">Đã làm</option>
          <option value="REST">Nghỉ có chủ đích</option>
        </Select>
        <Textarea label="Ghi chú cho ngày này" rows={4} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Điều bạn muốn nhớ về hôm nay…" />
        <div className="flex flex-wrap justify-end gap-2">
          {log && <Button type="button" variant="ghost" className="mr-auto text-destructive" disabled={busy} onClick={() => onSave(null)}>Xoá ghi nhận</Button>}
          <Button type="submit" disabled={busy || !status}>{busy ? 'Đang lưu…' : 'Lưu ghi nhận'}</Button>
        </div>
      </form>
    </Modal>
  );
}
