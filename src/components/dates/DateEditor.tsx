'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { DATE_CATEGORIES, formatDaysLabel, getDateOccurrence } from '@/lib/dates';
import { calendarDateLabel, formatLunarFields, vietnamLunarDate, vietnamSolarDate } from '@/lib/vietnamCalendar';
import { parseISO } from 'date-fns';
import type { DateCategory, ImportantDate, ImportantDateCalendar } from '@/types/database';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';

const QUICK_LEADS = [{ value: 0, label: 'Đúng ngày' }, { value: 3, label: '3 ngày' }, { value: 7, label: '7 ngày' }, { value: 14, label: '14 ngày' }] as const;

export function DateEditor({
  item, initialDate, today, busy, onClose, onSave,
}: {
  item?: ImportantDate;
  initialDate?: string;
  today: string;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Partial<ImportantDate>) => void;
}) {
  const baseDate = item?.event_date.slice(0, 10) ?? initialDate ?? '';
  const initialLunar = baseDate ? vietnamLunarDate(baseDate) : null;
  const [title, setTitle] = useState(item?.title ?? '');
  const [category, setCategory] = useState<DateCategory>(item?.category ?? 'BIRTHDAY');
  const [basis, setBasis] = useState<ImportantDateCalendar>(item?.calendar_system ?? 'SOLAR');
  const [solar, setSolar] = useState(baseDate);
  const [lunar, setLunar] = useState({
    day: initialLunar?.day.toString() ?? '', month: initialLunar?.month.toString() ?? '',
    year: initialLunar?.year.toString() ?? vietnamLunarDate(today)?.year.toString() ?? '', leap: initialLunar?.leap ?? false,
  });
  const [recurring, setRecurring] = useState(item?.is_recurring ?? true);
  const [enabled, setEnabled] = useState(item?.reminder_enabled !== false);
  const [lead, setLead] = useState(String(item?.reminder_days_before ?? 7));
  const [custom, setCustom] = useState(!QUICK_LEADS.some(({ value }) => value === (item?.reminder_days_before ?? 7)));
  const lunarComplete = !!lunar.day && !!lunar.month && !!lunar.year;
  const lunarSolar = lunarComplete ? vietnamSolarDate({
    day: Number(lunar.day), month: Number(lunar.month), year: Number(lunar.year), leap: lunar.leap,
  }) : null;
  const anchor = basis === 'LUNAR' ? lunarSolar : solar;
  const otherDate = basis === 'SOLAR' && solar ? vietnamLunarDate(solar) : null;
  const validLead = !enabled || (lead !== '' && Number.isSafeInteger(Number(lead)) && Number(lead) >= 0 && Number(lead) <= Math.max(365, item?.reminder_days_before ?? 0));
  const preview = anchor && validLead ? getDateOccurrence({
    event_date: anchor, calendar_system: basis, is_recurring: recurring,
    reminder_days_before: Number(lead) || 0, reminder_enabled: enabled,
  }, parseISO(today)) : null;

  const setCalendar = (next: ImportantDateCalendar) => {
    if (next === basis) return;
    if (next === 'SOLAR' && lunarSolar) setSolar(lunarSolar);
    if (next === 'LUNAR' && solar) {
      const converted = vietnamLunarDate(solar);
      if (converted) setLunar({ day: String(converted.day), month: String(converted.month), year: String(converted.year), leap: converted.leap });
    }
    setBasis(next);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!anchor || !title.trim() || !validLead || busy || !preview) return;
    const fields = new FormData(event.currentTarget);
    onSave({
      title: title.trim(), person_name: String(fields.get('person') ?? '').trim() || null,
      notes: String(fields.get('notes') ?? '').trim() || null, event_date: anchor, category, is_recurring: recurring,
      reminder_days_before: Number(lead) || 0,
      ...(basis === 'LUNAR' || item?.calendar_system === 'LUNAR' ? { calendar_system: basis } : {}),
      ...(!enabled || item?.reminder_enabled === false ? { reminder_enabled: enabled } : {}),
    });
  };

  return (
    <Modal isOpen onClose={onClose} title={item ? 'Chỉnh sửa ngày quan trọng' : 'Thêm ngày quan trọng'} maxWidth="lg">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Tên sự kiện" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ Sinh nhật mẹ" required />
        <div className="grid gap-2 sm:grid-cols-2">
          <Select label="Loại sự kiện" value={category} onChange={(event) => {
            const next = event.target.value as DateCategory;
            setCategory(next);
            if (!item) setRecurring(next === 'BIRTHDAY' || next === 'ANNIVERSARY' || next === 'HOLIDAY');
          }}>
            {Object.entries(DATE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Input label="Người liên quan" name="person" defaultValue={item?.person_name ?? ''} placeholder="Không bắt buộc" />
        </div>
        <fieldset className="space-y-2 rounded-xl border border-border p-3">
          <legend className="px-1 text-sm font-semibold text-foreground">Ngày gốc</legend>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={basis === 'SOLAR' ? 'secondary' : 'outline'} aria-pressed={basis === 'SOLAR'} onClick={() => setCalendar('SOLAR')}>Dương lịch</Button>
            <Button type="button" size="sm" variant={basis === 'LUNAR' ? 'secondary' : 'outline'} aria-pressed={basis === 'LUNAR'} onClick={() => setCalendar('LUNAR')}>Âm lịch Việt Nam</Button>
          </div>
          {basis === 'SOLAR' ? (
            <>
              <Input label="Ngày dương" type="date" value={solar} onChange={(event) => setSolar(event.target.value)} required />
              {otherDate && <p className="text-xs text-text-muted">Tương ứng {formatLunarFields(otherDate, true)}</p>}
            </>
          ) : (
            <>
              <div className="grid grid-cols-[1fr_1fr_1.25fr] gap-1.5">
                {([{ key: 'day', label: 'Ngày âm', min: 1, max: 30 }, { key: 'month', label: 'Tháng âm', min: 1, max: 12 }, { key: 'year', label: 'Năm âm', min: 1800, max: 2199 }] as const).map(({ key, label, min, max }) => (
                  <Input key={key} label={label} type="number" inputMode="numeric" step={1} min={min} max={max} value={lunar[key]} onChange={(event) => setLunar({ ...lunar, [key]: event.target.value })} required />
                ))}
              </div>
              <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={lunar.leap} onChange={(event) => setLunar({ ...lunar, leap: event.target.checked })} className="size-4 accent-primary" /> Tháng nhuận</label>
              {lunarSolar ? <p className="text-xs text-text-muted">Tương ứng <strong className="text-foreground">{calendarDateLabel(lunarSolar)}</strong> dương lịch</p>
                : lunarComplete && <p role="alert" className="text-xs text-destructive">Ngày âm này không có trong tháng đã chọn hoặc nằm ngoài phạm vi quy đổi.</p>}
            </>
          )}
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={recurring} onChange={(event) => setRecurring(event.target.checked)} className="size-4 accent-primary" /> Lặp hằng năm theo {basis === 'LUNAR' ? 'âm lịch' : 'dương lịch'}</label>
          {basis === 'LUNAR' && recurring && (lunar.leap || lunar.day === '30') && (
            <p className="text-xs text-text-muted">Nếu năm đó không có tháng nhuận tương ứng, app dùng tháng thường. Nếu tháng chỉ có 29 ngày, app dùng ngày cuối tháng.</p>
          )}
          {basis === 'SOLAR' && recurring && solar.endsWith('-02-29') && <p className="text-xs text-text-muted">Năm không nhuận sẽ dùng ngày 28/02.</p>}
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-foreground">Lịch nhắc</legend>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_LEADS.map(({ value, label }) => <Button type="button" key={value} size="sm" aria-pressed={enabled && !custom && Number(lead) === value} variant={enabled && !custom && Number(lead) === value ? 'secondary' : 'outline'} onClick={() => { setLead(String(value)); setCustom(false); setEnabled(true); }}>{label}</Button>)}
            <Button type="button" size="sm" variant={enabled && custom ? 'secondary' : 'outline'} aria-pressed={enabled && custom} onClick={() => { setEnabled(true); setCustom(true); }}>Tuỳ chọn</Button>
            <Button type="button" size="sm" variant={!enabled ? 'secondary' : 'outline'} aria-pressed={!enabled} onClick={() => setEnabled(false)}>Tắt nhắc</Button>
          </div>
          {custom && enabled && <Input label="Số ngày nhắc trước" type="number" min={0} max={Math.max(365, item?.reminder_days_before ?? 0)} step={1} value={lead} onChange={(event) => setLead(event.target.value)} required />}
          {preview && (
            <div className="rounded-xl bg-secondary p-3 text-xs leading-relaxed text-text-secondary">
              <p><strong className="text-foreground">{preview.days < 0 ? 'Đã diễn ra' : 'Lần tới'}</strong> · {calendarDateLabel(preview.date)}{preview.days >= 0 && ` · ${formatDaysLabel(preview.days)}`}</p>
              {preview.reminderDate && preview.days >= 0 && <p className="mt-1 flex items-start gap-1.5"><Bell aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" /> {preview.reminderDate === preview.date
                ? 'Nhắc đúng ngày. Nếu bạn bật thông báo, bản tin sẽ gửi lúc 08:00 ngày đó.'
                : `Chuông nhắc từ ${calendarDateLabel(preview.reminderDate)}. Nếu bạn bật thông báo, bản tin sẽ gửi lúc 08:00 ngày bắt đầu nhắc và ngày diễn ra.`}</p>}
            </div>
          )}
          {enabled && <Link href="/app/settings#push" className="inline-flex min-h-8 items-center text-xs font-medium text-primary hover:underline">Cài đặt thông báo thiết bị</Link>}
        </fieldset>
        <Textarea label="Ghi chú" name="notes" defaultValue={item?.notes ?? ''} rows={2} placeholder="Ví dụ Chuẩn bị quà, đặt bàn…" />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Huỷ</Button>
          <Button type="submit" disabled={busy || !preview || !title.trim()}>{busy ? 'Đang lưu…' : 'Lưu ngày quan trọng'}</Button>
        </div>
      </form>
    </Modal>
  );
}
