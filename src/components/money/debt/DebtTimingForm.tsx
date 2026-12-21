'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { DebtTiming } from '@/lib/debtFundingPlan';

export function DebtTimingForm({ timing, busy, onSave, onClose }: {
  timing: DebtTiming;
  busy: boolean;
  onSave: (timing: DebtTiming) => Promise<void>;
  onClose: () => void;
}) {
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const fields = new FormData(event.currentTarget);
    const next = {
      statement_day: Number(fields.get('statement')),
      card_due_day: Number(fields.get('due')),
      payday: Number(fields.get('payday')),
    };
    if (Object.values(next).some((day) => !Number.isInteger(day) || day < 1 || day > 31)) {
      setError('Nhập ngày trong khoảng 1 đến 31.');
      return;
    }
    try {
      await onSave(next);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được lịch.');
    }
  }

  return (
    <Modal isOpen title="Lịch sao kê và nhận lương" maxWidth="sm" onClose={() => { if (!busy) onClose(); }}>
      <form className="space-y-4" onSubmit={submit}>
        <fieldset disabled={busy} className="space-y-3">
          <Input name="statement" label="Ngày chốt sao kê hằng tháng" type="number" min={1} max={31} required defaultValue={timing.statement_day} />
          <Input name="due" label="Hạn thanh toán vào tháng sau" type="number" min={1} max={31} required defaultValue={timing.card_due_day} />
          <Input name="payday" label="Ngày nhận lương hằng tháng" type="number" min={1} max={31} required defaultValue={timing.payday} />
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu lịch'}</Button>
        </div>
      </form>
    </Modal>
  );
}
