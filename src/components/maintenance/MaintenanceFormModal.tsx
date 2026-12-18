'use client';

import { useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  addIntervalToDate, computeNextDueDate, MAINTENANCE_CATEGORIES, MAINTENANCE_TEMPLATES, RECURRENCE_MODE_LABELS, toISODate,
} from '@/lib/maintenance';
import { workDateLabel, workDateOffset } from '@/lib/maintenanceWorkspace';
import { parseISO } from 'date-fns';
import type { MaintenanceCategory, MaintenanceIntervalUnit, MaintenanceItem, MaintenanceRecurrenceMode } from '@/types/database';
import type { CreateMaintenanceItemInput } from '@/services/maintenance';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/utils';

type Payload = Omit<CreateMaintenanceItemInput, 'user_id'>;

function text(form: FormData, name: string) {
  return String(form.get(name) ?? '').trim();
}
function optionalNumber(form: FormData, name: string) {
  const value = text(form, name);
  return value === '' ? null : Number(value);
}

export function MaintenanceFormModal({
  isOpen, onClose, editingItem: item, today, onSave, isSaving = false,
}: {
  isOpen: boolean;
  onClose: () => void;
  editingItem?: MaintenanceItem;
  today: string;
  onSave: (payload: Payload, editingId?: string) => Promise<void>;
  isSaving?: boolean;
}) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [category, setCategory] = useState<MaintenanceCategory>(item?.category ?? 'PERSONAL_CARE');
  const [mode, setMode] = useState<MaintenanceRecurrenceMode>(item?.recurrence_mode ?? 'AFTER_COMPLETION');
  const [intervalValue, setIntervalValue] = useState(String(item?.interval_value ?? 30));
  const [unit, setUnit] = useState<MaintenanceIntervalUnit>(item?.interval_unit ?? 'DAY');
  const [remind, setRemind] = useState(String(item?.remind_before_days ?? 3));
  const [lastDone, setLastDone] = useState(item?.last_done_at ?? '');
  const [manualDate, setManualDate] = useState<string | null>(item?.next_due_at ?? null);
  const [intervalKm, setIntervalKm] = useState(item?.interval_km?.toString() ?? '');
  const [estimatedCost, setEstimatedCost] = useState(item?.estimated_cost?.toString() ?? '');
  const [autoRenew, setAutoRenew] = useState(item?.auto_renew ?? false);
  const [notes, setNotes] = useState(item?.notes ?? '');

  const interval = Math.max(1, Number(intervalValue) || 1);
  const suggestion = lastDone && mode !== 'FIXED_CALENDAR'
    ? toISODate(addIntervalToDate(parseISO(lastDone), interval, unit))
    : today;
  const due = manualDate ?? suggestion;
  const afterFirst = due ? computeNextDueDate({
    recurrenceMode: mode, intervalValue: interval, intervalUnit: unit, doneAt: due, currentDueAt: due,
  }) : '';
  const vehicleFields = mode === 'USAGE_BASED' || category === 'VEHICLE';

  const applyTemplate = (key: string) => {
    const template = MAINTENANCE_TEMPLATES.find((entry) => entry.key === key);
    if (!template) return;
    setTitle(template.title);
    setCategory(template.category);
    setMode(template.recurrence_mode);
    setIntervalValue(String(template.interval_value));
    setUnit(template.interval_unit);
    setRemind(String(template.remind_before_days));
    setIntervalKm(template.interval_km?.toString() ?? '');
    setEstimatedCost(template.estimated_cost?.toString() ?? '');
    setAutoRenew(Boolean(template.auto_renew));
    setNotes(template.notes ?? '');
    setManualDate(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving || !title.trim() || !due) return;
    const fields = new FormData(event.currentTarget);
    const odo = vehicleFields ? optionalNumber(fields, 'currentOdo') : item?.current_odo ?? null;
    await onSave({
      title: title.trim(), category, recurrence_mode: mode, interval_value: interval,
      interval_unit: unit, remind_before_days: Math.max(0, Number(remind) || 0),
      last_done_at: lastDone || null, next_due_at: due,
      vehicle_name: vehicleFields ? text(fields, 'vehicle') || null : item?.vehicle_name ?? null,
      interval_km: intervalKm ? Number(intervalKm) : null,
      last_odo: item?.last_odo ?? odo,
      current_odo: odo,
      provider_name: text(fields, 'provider') || null,
      provider_contact: text(fields, 'contact') || null,
      estimated_cost: estimatedCost !== '' ? Number(estimatedCost) : null,
      auto_renew: autoRenew,
      notes: notes.trim() || null,
      is_active: item?.is_active ?? true,
    }, item?.id);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={item ? 'Chỉnh sửa việc định kỳ' : 'Thêm việc định kỳ'} maxWidth="xl">
      <form onSubmit={submit} className="space-y-4">
        {!item && (
          <Select aria-label="Điền từ mẫu" defaultValue="" onChange={(event) => applyTemplate(event.target.value)}>
            <option value="" disabled>Điền từ mẫu…</option>
            {MAINTENANCE_TEMPLATES.map((template) => <option key={template.key} value={template.key}>{template.title}</option>)}
          </Select>
        )}
        <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
          <Input label="Tên việc" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ Giặt chăn ga" required />
          <Select label="Danh mục" value={category} onChange={(event) => setCategory(event.target.value as MaintenanceCategory)}>
            {MAINTENANCE_CATEGORIES.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </Select>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-foreground">Việc này lặp thế nào?</legend>
          <div className="grid gap-1.5 sm:grid-cols-3">
            {(Object.entries(RECURRENCE_MODE_LABELS) as [MaintenanceRecurrenceMode, { label: string; hint: string }][]).map(([value, entry]) => (
              <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}
                className={cn('min-h-11 cursor-pointer rounded-xl border border-border px-2.5 py-2 text-left text-xs font-semibold hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring', mode === value && 'border-[#829775] bg-[#edf2e5] text-[#344b2b] dark:border-[#79916b] dark:bg-[#293626] dark:text-[#e7f2d8]')}>
                {entry.label}
              </button>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-text-secondary">{RECURRENCE_MODE_LABELS[mode].hint}</p>
        </fieldset>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Input label="Lặp mỗi" type="number" min={1} max={3650} step={1} value={intervalValue} onChange={(event) => setIntervalValue(event.target.value)} required />
          <Select label="Đơn vị" value={unit} onChange={(event) => setUnit(event.target.value as MaintenanceIntervalUnit)}>
            <option value="DAY">Ngày</option><option value="WEEK">Tuần</option><option value="MONTH">Tháng</option><option value="YEAR">Năm</option>
          </Select>
          <div className="col-span-2 sm:col-span-1">
            <Input label="Nhắc trước (ngày)" type="number" min={0} value={remind} onChange={(event) => setRemind(event.target.value)} required />
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border border-border bg-secondary/50 p-3">
          <div className="grid min-w-0 gap-2.5 sm:grid-cols-2">
            <Input label="Lần làm gần nhất" type="date" value={lastDone} onChange={(event) => setLastDone(event.target.value)} />
            <Input label={item ? 'Hạn theo chu kỳ' : 'Ngày đến hạn đầu tiên'} type="date" value={due} onChange={(event) => setManualDate(event.target.value)} required />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {!item && <Button type="button" variant="ghost" size="sm" onClick={() => setLastDone(today)}>Vừa làm hôm nay</Button>}
            {!item && <Button type="button" variant="ghost" size="sm" onClick={() => setLastDone(workDateOffset(today, -1))}>Đã làm hôm qua</Button>}
            {mode !== 'FIXED_CALENDAR' && lastDone && manualDate !== null && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setManualDate(null)}>Tính lại từ lần làm gần nhất</Button>
            )}
          </div>
          {afterFirst && <p className="text-xs text-text-secondary">Nếu làm đúng hạn kỳ này, kỳ sau đến hạn <strong className="text-foreground">{workDateLabel(afterFirst)}</strong>.</p>}
          {item?.snoozed_until && <p className="text-xs text-text-secondary">Ngày nhắc lại đang lưu <strong className="text-foreground">{workDateLabel(item.snoozed_until)}</strong>.</p>}
        </div>

        {vehicleFields && (
          <div className="grid gap-2 sm:grid-cols-3">
            <Input label="Tên xe" name="vehicle" defaultValue={item?.vehicle_name ?? ''} />
            <Input label="Chu kỳ (km)" type="number" min={1} step={1} value={intervalKm} onChange={(event) => setIntervalKm(event.target.value)} required={mode === 'USAGE_BASED'} />
            <Input label="Odo hiện tại (km)" name="currentOdo" type="number" min={0} step={1} defaultValue={item?.current_odo ?? ''} />
          </div>
        )}

        <details className="rounded-xl border border-border px-3 py-1">
          <summary className="group flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
            Chi phí, nơi làm &amp; ghi chú <ChevronDown aria-hidden="true" className="size-4 text-text-muted group-open:rotate-180" />
          </summary>
          <div className="grid gap-3 pb-3 sm:grid-cols-2">
            <Input label="Chi phí dự kiến (₫)" type="number" min={0} value={estimatedCost} onChange={(event) => setEstimatedCost(event.target.value)} />
            <Input label="Nơi thực hiện" name="provider" defaultValue={item?.provider_name ?? ''} />
            <Input label="Liên hệ / Địa chỉ / Link" name="contact" defaultValue={item?.provider_contact ?? ''} />
            {category === 'SUBSCRIPTION' && (
              <label className="flex items-center gap-2 text-sm text-text-secondary"><input type="checkbox" checked={autoRenew} onChange={(event) => setAutoRenew(event.target.checked)} /> Dịch vụ tự gia hạn</label>
            )}
            <div className="sm:col-span-2"><Textarea label="Ghi chú" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
          </div>
        </details>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>Huỷ</Button>
          <Button type="submit" disabled={isSaving || !title.trim() || !due}>{isSaving ? 'Đang lưu…' : item ? 'Lưu thay đổi' : 'Thêm việc'}</Button>
        </div>
      </form>
    </Modal>
  );
}
