'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export function MoneyForm({ title, busy, onClose, onSave, children, submitLabel = 'Lưu', disabled = false }: {
  title: string;
  busy: boolean;
  onClose: () => void;
  onSave: (fields: FormData) => Promise<void>;
  children: ReactNode;
  submitLabel?: string;
  disabled?: boolean;
}) {
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || disabled) return;
    setError('');
    try {
      await onSave(new FormData(event.currentTarget));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không lưu được thay đổi.');
    }
  }

  return (
    <Modal isOpen title={title} onClose={() => { if (!busy) onClose(); }} maxWidth="lg">
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="min-w-0 space-y-3">{children}</fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Hủy</Button>
          <Button type="submit" disabled={busy || disabled}>{busy ? 'Đang lưu…' : submitLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function moneyFormText(fields: FormData, key: string) {
  return String(fields.get(key) ?? '').trim();
}
