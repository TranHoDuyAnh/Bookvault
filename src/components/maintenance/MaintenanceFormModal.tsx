'use client';

import { useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  addIntervalToDate, computeNextDueDate, MAINTENANCE_CATEGORIES, MAINTENANCE_TEMPLATES, RECURRENCE_MODE_LABELS, toISODate,
} from '@/lib/maintenance';
import { workDateLabel, workDateOffset } from '@/lib/maintenanceWorkspace';
import { parseISO } from 'date-fns';
import type { CustomMaintenanceCategory, MaintenanceCategory, MaintenanceIntervalUnit, MaintenanceItem, MaintenanceRecurrenceMode } from '@/types/database';
import type { CreateMaintenanceItemInput } from '@/services/maintenance';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';

type Payload = Omit<CreateMaintenanceItemInput, 'user_id'>;

function text(form: FormData, name: string) {
  return String(form.get(name) ?? '').trim();
}
export function MaintenanceFormModal({
  isOpen, onClose, editingItem: item, today, onSave, isSaving = false, categories, categoriesError, onCreateCategory,
}: {
  isOpen: boolean;
  onClose: () => void;
  editingItem?: MaintenanceItem;
  today: string;
  onSave: (payload: Payload, editingId?: string) => Promise<void>;
  isSaving?: boolean;
  categories: CustomMaintenanceCategory[];
  categoriesError?: string;
  onCreateCategory: (name: string) => Promise<CustomMaintenanceCategory>;
}) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [category, setCategory] = useState<MaintenanceCategory>(item?.category ?? 'OTHER');
  const [customCategoryId, setCustomCategoryId] = useState(item?.custom_category_id ?? null);
  const [newCategoryName, setNewCategoryName] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [mode, setMode] = useState<MaintenanceRecurrenceMode>(item?.recurrence_mode ?? 'AFTER_COMPLETION');
  const [intervalValue, setIntervalValue] = useState(String(item?.interval_value ?? 30));
  const [unit, setUnit] = useState<MaintenanceIntervalUnit>(item?.interval_unit ?? 'DAY');
  const [remind, setRemind] = useState(String(item?.remind_before_days ?? 3));
  const [lastDone, setLastDone] = useState(item?.last_done_at ?? '');
  const [manualDate, setManualDate] = useState<string | null>(item?.next_due_at ?? null);
  const [intervalKm, setIntervalKm] = useState(item?.interval_km?.toString() ?? '');
  const [currentOdo, setCurrentOdo] = useState(item?.current_odo?.toString() ?? '');
  const [estimatedCost, setEstimatedCost] = useState(item?.estimated_cost?.toString() ?? '');
  const [autoRenew, setAutoRenew] = useState(item?.auto_renew ?? false);
  const [notes, setNotes] = useState(item?.notes ?? '');

  const interval = Math.min(3650, Math.max(1, Number(intervalValue) || 1));
  const suggestion = lastDone && mode !== 'FIXED_CALENDAR'
    ? toISODate(addIntervalToDate(parseISO(lastDone), interval, unit))
    : today;
  const due = manualDate ?? suggestion;
  const afterFirst = due ? computeNextDueDate({
    recurrenceMode: mode, intervalValue: interval, intervalUnit: unit, doneAt: due, currentDueAt: due,
  }) : '';
  const usesMileage = mode === 'USAGE_BASED';
  const hasVehicleName = usesMileage || category === 'VEHICLE' || !!item?.vehicle_name;

  const applyTemplate = (key: string) => {
    const template = MAINTENANCE_TEMPLATES.find((entry) => entry.key === key);
    if (!template) return;
    setTitle(template.title);
    setCategory(template.category);
    setCustomCategoryId(null);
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

  const createCategory = async () => {
    const name = newCategoryName?.trim();
    if (!name || creatingCategory || isSaving) return;
    setCreatingCategory(true);
    setCategoryError('');
    try {
      const created = await onCreateCategory(name);
      setCustomCategoryId(created.id);
      setNewCategoryName(null);
    } catch (error) {
      setCategoryError(error instanceof Error ? error.message : 'Không tạo được danh mục.');
    } finally {
      setCreatingCategory(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving || creatingCategory || !title.trim() || !due) return;
    const fields = new FormData(event.currentTarget);
    const odo = usesMileage ? (currentOdo === '' ? null : Number(currentOdo)) : item?.current_odo ?? null;
    await onSave({
      title: title.trim(), category, recurrence_mode: mode, interval_value: interval,
      ...(customCategoryId || item?.custom_category_id ? { custom_category_id: customCategoryId } : {}),
      interval_unit: unit, remind_before_days: Math.max(0, Number(remind) || 0),
      last_done_at: lastDone || null, next_due_at: due,
      vehicle_name: hasVehicleName ? text(fields, 'vehicle') || null : null,
      interval_km: usesMileage ? Number(intervalKm) : item?.interval_km ?? null,
      last_odo: item?.last_odo ?? (usesMileage ? odo : null),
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
    <Modal isOpen={isOpen} onClose={() => { if (!creatingCategory) onClose(); }} title={item ? 'Sửa việc' : 'Thêm việc'} maxWidth="md">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Tên việc" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ Rửa xe" required />
        <div className="grid grid-cols-2 gap-2">
          <Input label="Lặp mỗi" type="number" min={1} max={3650} step={1} value={intervalValue} onChange={(event) => setIntervalValue(event.target.value)} required />
          <Select label="Đơn vị" value={unit} onChange={(event) => setUnit(event.target.value as MaintenanceIntervalUnit)}>
            <option value="DAY">Ngày</option><option value="WEEK">Tuần</option><option value="MONTH">Tháng</option><option value="YEAR">Năm</option>
          </Select>
        </div>
        {due && (
          <p className="text-xs text-text-secondary">
            {item ? 'Hạn hiện tại' : 'Hạn đầu tiên'} <strong className="text-foreground">{due === today ? 'hôm nay' : workDateLabel(due)}</strong>
            {usesMileage && intervalKm && ` hoặc sau ${Number(intervalKm).toLocaleString('vi-VN')} km`}.
          </p>
        )}

        <details className="rounded-xl border border-border px-3 py-1"
          onInvalidCapture={(event) => { event.currentTarget.open = true; }}>
          <summary className="group flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
            Tùy chọn <ChevronDown aria-hidden="true" className="size-4 text-text-muted group-open:rotate-180" />
          </summary>
          <div className="space-y-4 pb-3">
            <div className="space-y-2">
              <Select label="Danh mục" value={customCategoryId ?? category} disabled={creatingCategory}
                onChange={(event) => {
                  const value = event.target.value;
                  const builtIn = MAINTENANCE_CATEGORIES.find((entry) => entry.value === value);
                  if (builtIn) setCategory(builtIn.value);
                  setCustomCategoryId(builtIn ? null : value);
                }}>
                <option value="OTHER">Không phân loại</option>
                {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                {customCategoryId && !categories.some(({ id }) => id === customCategoryId) && (
                  <option value={customCategoryId}>Danh mục riêng đang dùng</option>
                )}
                {MAINTENANCE_CATEGORIES.filter((entry) => entry.value !== 'OTHER').map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
              </Select>
              {categoriesError ? <p className="text-xs text-text-secondary">{categoriesError}</p> : newCategoryName === null ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setNewCategoryName('')}>Tạo danh mục mới</Button>
              ) : (
                <div className="space-y-2 rounded-lg border border-border p-2.5">
                  <Input label="Tên danh mục mới" placeholder="Ví dụ Xe cộ" maxLength={40}
                    value={newCategoryName} error={categoryError || undefined} disabled={creatingCategory}
                    onChange={(event) => { setNewCategoryName(event.target.value); setCategoryError(''); }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        void createCategory();
                      }
                    }} />
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" disabled={creatingCategory || isSaving || !newCategoryName.trim()} onClick={createCategory}>
                      {creatingCategory ? 'Đang tạo…' : 'Tạo danh mục'}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" disabled={creatingCategory}
                      onClick={() => { setNewCategoryName(null); setCategoryError(''); }}>Hủy tạo</Button>
                  </div>
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label={item ? 'Hạn theo chu kỳ' : 'Ngày đến hạn đầu tiên'} type="date" value={due} onChange={(event) => setManualDate(event.target.value || null)} />
              <Input label="Nhắc trước (ngày)" type="number" min={0} value={remind} onChange={(event) => setRemind(event.target.value)} required />
              <div className="sm:col-span-2">
                <Select label="Cách tính chu kỳ" value={mode} onChange={(event) => setMode(event.target.value as MaintenanceRecurrenceMode)}>
                  {Object.entries(RECURRENCE_MODE_LABELS).map(([value, entry]) => <option key={value} value={value}>{entry.label}</option>)}
                </Select>
                <p className="mt-1.5 text-xs text-text-secondary">{RECURRENCE_MODE_LABELS[mode].hint}</p>
              </div>
              <Input label="Lần làm gần nhất" type="date" value={lastDone} onChange={(event) => setLastDone(event.target.value)} />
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

            {usesMileage && (
              <div className="grid grid-cols-2 gap-2">
                <Input label="Chu kỳ (km)" type="number" min={1} step={1} value={intervalKm} onChange={(event) => setIntervalKm(event.target.value)} required />
                <Input label="Odo hiện tại (km)" type="number" min={0} step={1} value={currentOdo} onChange={(event) => setCurrentOdo(event.target.value)} />
              </div>
            )}

            <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
              {!item && (
                <Select label="Điền từ mẫu" defaultValue="" onChange={(event) => applyTemplate(event.target.value)}>
                  <option value="" disabled>Chọn mẫu</option>
                  {MAINTENANCE_TEMPLATES.map((template) => <option key={template.key} value={template.key}>{template.title}</option>)}
                </Select>
              )}
              {hasVehicleName && <Input label="Tên xe" name="vehicle" defaultValue={item?.vehicle_name ?? ''} />}
              <Input label="Chi phí dự kiến (₫)" type="number" min={0} value={estimatedCost} onChange={(event) => setEstimatedCost(event.target.value)} />
              <Input label="Nơi thực hiện" name="provider" defaultValue={item?.provider_name ?? ''} />
              <Input label="Liên hệ / Địa chỉ / Link" name="contact" defaultValue={item?.provider_contact ?? ''} />
              {category === 'SUBSCRIPTION' && (
                <label className="flex items-center gap-2 text-sm text-text-secondary"><input type="checkbox" checked={autoRenew} onChange={(event) => setAutoRenew(event.target.checked)} /> Dịch vụ tự gia hạn</label>
              )}
              <div className="sm:col-span-2"><Textarea label="Ghi chú" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
            </div>
          </div>
        </details>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving || creatingCategory}>Huỷ</Button>
          <Button type="submit" disabled={isSaving || creatingCategory || !title.trim() || !due}>{isSaving ? 'Đang lưu…' : item ? 'Lưu thay đổi' : 'Thêm việc'}</Button>
        </div>
      </form>
    </Modal>
  );
}
