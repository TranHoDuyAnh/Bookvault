'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { snoozeBaseDate, workDateLabel, workDateOffset } from '@/lib/maintenanceWorkspace';
import type { MaintenanceItem } from '@/types/database';

export function MaintenanceSnoozeModal({
  item, today, busy, onClose, onSave,
}: {
  item: MaintenanceItem;
  today: string;
  busy: boolean;
  onClose: () => void;
  onSave: (next: string | null) => void;
}) {
  const base = snoozeBaseDate(item.next_due_at, today);
  const earliest = workDateOffset(base, 1);
  const [date, setDate] = useState(item.snoozed_until && item.snoozed_until >= earliest ? item.snoozed_until : earliest);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!busy && date >= earliest) onSave(date);
  };

  return (
    <Modal isOpen onClose={onClose} title={`Hoãn: ${item.title}`} description="Chọn ngày nhắc lại cho lần này." maxWidth="sm">
      <form onSubmit={submit} className="space-y-4">
        <dl className="grid gap-2 rounded-xl bg-secondary p-3 text-sm">
          <div className="flex flex-wrap justify-between gap-1.5"><dt className="text-text-secondary">Hạn theo chu kỳ</dt><dd className="font-semibold tabular-nums">{workDateLabel(item.next_due_at)}</dd></div>
          {item.snoozed_until && <div className="flex flex-wrap justify-between gap-1.5"><dt className="text-text-secondary">Ngày nhắc lại đã lưu</dt><dd className="font-semibold tabular-nums">{workDateLabel(item.snoozed_until)}</dd></div>}
        </dl>
        <div role="group" aria-label="Chọn nhanh ngày nhắc lại" className="flex flex-wrap gap-1.5">
          {[1, 3, 7].map((days) => {
            const value = workDateOffset(base, days);
            return <Button key={days} type="button" size="sm" aria-pressed={date === value} variant={date === value ? 'secondary' : 'outline'} onClick={() => setDate(value)}>
              {base === today ? days === 1 ? 'Ngày mai' : `${days} ngày nữa` : `Sau hạn ${days} ngày`}
            </Button>;
          })}
        </div>
        <Input label="Nhắc lại vào ngày" type="date" value={date} min={earliest} required onChange={(event) => setDate(event.target.value)} />
        <div className="flex flex-wrap justify-between gap-2">
          {item.snoozed_until ? <Button type="button" variant="outline" disabled={busy} onClick={() => onSave(null)}>Bỏ hoãn</Button> : <span />}
          <Button type="submit" disabled={busy || !date || date < earliest || date === item.snoozed_until}>{busy ? 'Đang lưu…' : 'Lưu ngày nhắc'}</Button>
        </div>
      </form>
    </Modal>
  );
}
