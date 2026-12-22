'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { WEEKDAY_LABELS, emptyItem, isTimed } from '@/lib/fitness';
import { cn } from '@/lib/utils';
import type { TemplateInput } from '@/services/fitness';
import type { WorkoutItem, WorkoutKind, WorkoutSlot } from '@/types/database';

export interface TemplateDraft {
  name: string;
  kind: WorkoutKind;
  rounds: number;
  slot: WorkoutSlot;
  weekdays: number[];
  notes: string | null;
  items: WorkoutItem[];
  calories?: number | null;
}

interface FormItem {
  name: string;
  mode: 'REPS' | 'TIME';
  sets: string;
  repMin: string;
  repMax: string;
  seconds: string;
  weightKg: string;
  restSeconds: string;
  notes: string;
}

const toForm = (item: WorkoutItem): FormItem => ({
  name: item.name,
  mode: isTimed(item) ? 'TIME' : 'REPS',
  sets: String(item.sets),
  repMin: item.repMin?.toString() ?? '',
  repMax: item.repMax?.toString() ?? '',
  seconds: item.seconds?.toString() ?? '',
  weightKg: item.weightKg?.toString() ?? '',
  restSeconds: String(item.restSeconds),
  notes: item.notes,
});

const num = (v: string): number | null => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

function toItem(f: FormItem, kind: WorkoutKind): WorkoutItem | string {
  const name = f.name.trim();
  if (!name) return 'Mỗi bài cần có tên.';
  const sets = kind === 'CIRCUIT' ? 1 : Math.max(1, Math.round(num(f.sets) ?? 1));
  const rest = Math.max(0, Math.round(num(f.restSeconds) ?? 0));

  if (f.mode === 'TIME') {
    const seconds = Math.round(num(f.seconds) ?? 0);
    if (seconds <= 0) return `"${name}": nhập số giây.`;
    return { name, sets, repMin: null, repMax: null, seconds, weightKg: num(f.weightKg), restSeconds: rest, notes: f.notes.trim() };
  }

  const repMin = Math.round(num(f.repMin) ?? 0);
  const repMax = Math.round(num(f.repMax) ?? repMin);
  if (repMin <= 0) return `"${name}": nhập số lần.`;
  if (repMax < repMin) return `"${name}": số lần tối đa phải lớn hơn hoặc bằng tối thiểu.`;
  return { name, sets, repMin, repMax, seconds: null, weightKg: num(f.weightKg), restSeconds: rest, notes: f.notes.trim() };
}

interface TemplateFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initial: TemplateDraft | null;
  isEditing: boolean;
  isSaving?: boolean;
  onSave: (input: TemplateInput) => Promise<void>;
}

export function TemplateFormModal(props: TemplateFormModalProps) {
  // Remount on open so the form always starts from `initial`.
  if (!props.isOpen) return null;
  return <TemplateForm {...props} />;
}

function TemplateForm({ onClose, initial, isEditing, isSaving, onSave }: TemplateFormModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<WorkoutKind>(initial?.kind ?? 'STRENGTH');
  const [rounds, setRounds] = useState(String(initial?.rounds ?? 1));
  const [slot, setSlot] = useState<WorkoutSlot>(initial?.slot ?? 'ANY');
  const [weekdays, setWeekdays] = useState<number[]>(initial?.weekdays ?? []);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [calories, setCalories] = useState(initial?.calories?.toString() ?? '');
  const [items, setItems] = useState<FormItem[]>(
    (initial?.items?.length ? initial.items : [emptyItem()]).map(toForm)
  );

  const patch = (index: number, change: Partial<FormItem>) =>
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...change } : it)));

  const move = (index: number, dir: -1 | 1) =>
    setItems((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const toggleDay = (d: number) =>
    setWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Hãy đặt tên cho buổi tập.');
    if (items.length === 0) return toast.error('Thêm ít nhất một bài tập.');

    const parsed: WorkoutItem[] = [];
    for (const f of items) {
      const result = toItem(f, kind);
      if (typeof result === 'string') return toast.error(result);
      parsed.push(result);
    }

    const kcal = num(calories);
    if (kcal !== null && (kcal < 1 || kcal > 10000)) return toast.error('Calo nhập từ 1 đến 10000.');

    try {
      await onSave({
        // Left out when empty on a database without the column, so saving still works there.
        ...(kcal !== null || initial?.calories !== undefined ? { calories: kcal } : {}),
        name: name.trim(),
        kind,
        rounds: kind === 'CIRCUIT' ? Math.min(20, Math.max(1, Math.round(num(rounds) ?? 1))) : 1,
        slot,
        weekdays,
        notes: notes.trim() || null,
        items: parsed,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không lưu được.');
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={isEditing ? 'Sửa buổi tập' : 'Buổi tập mới'} maxWidth="2xl">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Tên buổi tập" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Push A" />

        <div className="grid grid-cols-2 gap-3">
          <Select label="Kiểu" value={kind} onChange={(e) => setKind(e.target.value as WorkoutKind)}>
            <option value="STRENGTH">Tạ: nhiều set mỗi bài</option>
            <option value="CIRCUIT">Vòng: lặp lại nhiều vòng</option>
          </Select>
          {kind === 'CIRCUIT' ? (
            <Input label="Số vòng" inputMode="numeric" value={rounds} onChange={(e) => setRounds(e.target.value.replace(/\D/g, ''))} />
          ) : (
            <Select label="Buổi" value={slot} onChange={(e) => setSlot(e.target.value as WorkoutSlot)}>
              <option value="ANY">Bất kỳ</option>
              <option value="MORNING">Sáng</option>
              <option value="EVENING">Tối</option>
            </Select>
          )}
        </div>

        {kind === 'CIRCUIT' && (
          <Select label="Buổi" value={slot} onChange={(e) => setSlot(e.target.value as WorkoutSlot)}>
            <option value="ANY">Bất kỳ</option>
            <option value="MORNING">Sáng</option>
            <option value="EVENING">Tối</option>
          </Select>
        )}

        <Input label="Calo ước tính (kcal, có thể bỏ trống)" inputMode="numeric" value={calories} onChange={(e) => setCalories(e.target.value.replace(/\D/g, ''))} placeholder="Ví dụ: 250" />

        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-text-secondary">Ngày tập trong tuần</legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={weekdays.includes(d)}
                onClick={() => toggleDay(d)}
                className={cn(
                  'h-11 min-w-11 rounded-full border px-3 text-sm font-medium transition-colors',
                  weekdays.includes(d)
                    ? 'border-transparent bg-primary text-primary-foreground'
                    : 'border-border text-text-secondary'
                )}
              >
                {WEEKDAY_LABELS[d]}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-text-muted">Buổi tập sẽ hiện ở trang Hôm nay vào những ngày này.</p>
        </fieldset>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Bài tập</h3>
          {items.map((it, i) => (
            <div key={i} className="space-y-3 rounded-lg border border-border bg-card p-3">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input label={`Bài ${i + 1}`} value={it.name} onChange={(e) => patch(i, { name: e.target.value })} placeholder="Tên bài" />
                </div>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Đưa lên" className="flex h-11 w-11 items-center justify-center rounded-md text-text-muted disabled:opacity-30">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Đưa xuống" className="flex h-11 w-11 items-center justify-center rounded-md text-text-muted disabled:opacity-30">
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setItems((p) => p.filter((_, x) => x !== i))} aria-label="Xoá bài" className="flex h-11 w-11 items-center justify-center rounded-md text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Select label="Đo bằng" value={it.mode} onChange={(e) => patch(i, { mode: e.target.value as 'REPS' | 'TIME' })}>
                  <option value="REPS">Số lần</option>
                  <option value="TIME">Thời gian</option>
                </Select>
                {kind === 'STRENGTH' && (
                  <Input label="Số set" inputMode="numeric" value={it.sets} onChange={(e) => patch(i, { sets: e.target.value.replace(/\D/g, '') })} />
                )}
                {it.mode === 'TIME' ? (
                  <Input label="Giây" inputMode="numeric" value={it.seconds} onChange={(e) => patch(i, { seconds: e.target.value.replace(/\D/g, '') })} />
                ) : kind === 'CIRCUIT' ? (
                  <Input label="Số lần" inputMode="numeric" value={it.repMin} onChange={(e) => patch(i, { repMin: e.target.value.replace(/\D/g, ''), repMax: e.target.value.replace(/\D/g, '') })} />
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input label="Từ" inputMode="numeric" value={it.repMin} onChange={(e) => patch(i, { repMin: e.target.value.replace(/\D/g, '') })} />
                    <Input label="Đến" inputMode="numeric" value={it.repMax} onChange={(e) => patch(i, { repMax: e.target.value.replace(/\D/g, '') })} />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Input label="Tạ (kg, bỏ trống nếu không)" inputMode="decimal" value={it.weightKg} onChange={(e) => patch(i, { weightKg: e.target.value })} />
                <Input label="Nghỉ (giây)" inputMode="numeric" value={it.restSeconds} onChange={(e) => patch(i, { restSeconds: e.target.value.replace(/\D/g, '') })} />
              </div>

              <Input label="Ghi chú" value={it.notes} onChange={(e) => patch(i, { notes: e.target.value })} placeholder="Ví dụ: mỗi chân" />
            </div>
          ))}
          <Button type="button" variant="outline" className="w-full" onClick={() => setItems((p) => [...p, toForm(emptyItem())])}>
            <Plus className="h-4 w-4" /> Thêm bài
          </Button>
        </div>

        <Textarea label="Ghi chú chung" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Khởi động, thời gian nghỉ, lưu ý kỹ thuật…" />

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" className="flex-1" disabled={isSaving}>
            {isSaving ? 'Đang lưu…' : 'Lưu'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
