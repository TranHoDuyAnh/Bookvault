'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';

export function BudgetFundEditor({ busy, onSave, onClose }: {
  busy: boolean;
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
    if (!name) {
      setError('Nhập tên quỹ.');
      return;
    }
    try {
      await onSave(name);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không tạo được quỹ.');
    }
  }

  return (
    <Modal isOpen title="Thêm quỹ ngân sách" maxWidth="sm" onClose={() => { if (!busy) onClose(); }}>
      <form className="space-y-4" onSubmit={submit}>
        <Input name="name" label="Tên quỹ" placeholder="Ví dụ Du lịch" maxLength={60} required disabled={busy} error={error || undefined} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Thêm quỹ'}</Button>
        </div>
      </form>
    </Modal>
  );
}
