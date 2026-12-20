'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useScheduleLinkable } from '@/hooks/useFinancialCashflow';
import { BUDGET_PERIOD_LABELS, parseOpeningCash, SCHEDULE_CADENCES, type ScheduledOccurrence } from '@/lib/financialCashflow';
import { formatMoney, isMoneyDate, parseMoneyAmount } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { CashflowAction } from '@/services/financialCashflow';
import type { BudgetPeriod, CashKind, CashSettings, ScheduleCadence, ScheduleRule, SpendingLimit } from '@/types/financialCashflow';
import type { MoneyCategory } from '@/types/money';
import { PlanForm, planText } from './PlanSetup';

type CommonProps = { busy: boolean; onClose: () => void; onSave: (action: CashflowAction) => Promise<void> };

export function OpeningCashForm({ settings, today, busy, onClose, onSave }: CommonProps & { settings: CashSettings | null; today: string }) {
  return (
    <PlanForm title="Số dư đầu ngày" busy={busy} onClose={onClose} onSave={async (fields) => {
      const opening_on = planText(fields, 'date');
      const opening_amount = parseOpeningCash(planText(fields, 'amount'));
      if (!isMoneyDate(opening_on) || opening_on > today || opening_amount === null) throw new Error('Kiểm tra ngày đối chiếu và số dư đầu ngày.');
      await onSave({ type: 'opening', settings: { opening_on, opening_amount } });
    }}>
      <Input name="date" label="Ngày đối chiếu" type="date" min="1900-01-01" max={today} defaultValue={settings?.opening_on ?? today} required />
      <Input name="amount" label="Số dư đầu ngày (₫)" maxLength={19} inputMode="text" defaultValue={settings?.opening_amount}
        placeholder="Ví dụ 5.000.000" required />
      <p className="text-xs leading-relaxed text-text-muted">Nhập số tiền có thể sử dụng ngay trước các giao dịch trong ngày đã chọn. App sẽ cộng trừ giao dịch từ ngày đó trở đi.</p>
    </PlanForm>
  );
}

export function SpendingLimitForm({ item, categories, busy, onClose, onSave }: CommonProps & { item?: SpendingLimit; categories: MoneyCategory[] }) {
  const expenses = categories.filter((cat) => cat.kind === 'EXPENSE' && (!cat.is_archived || cat.id === item?.category_id));
  return (
    <PlanForm title={item ? 'Sửa ngân sách' : 'Thêm ngân sách'} busy={busy} onClose={onClose} onSave={async (fields) => {
      const amount = parseMoneyAmount(planText(fields, 'amount'));
      if (amount === null) throw new Error('Nhập hạn mức bằng số nguyên đồng lớn hơn 0.');
      await onSave({ type: 'save-budget', id: item?.id, draft: {
        amount, period: planText(fields, 'period') as BudgetPeriod, category_id: planText(fields, 'category') || null,
      } });
    }}>
      <Select name="period" label="Chu kỳ ngân sách" defaultValue={item?.period ?? 'MONTH'}>
        {Object.entries(BUDGET_PERIOD_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
      <Select name="category" label="Danh mục chi" defaultValue={item?.category_id ?? ''}>
        <option value="">Mọi khoản chi</option>
        {expenses.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
      </Select>
      <Input name="amount" label="Hạn mức (₫)" inputMode="numeric" maxLength={18} defaultValue={item?.amount} required />
    </PlanForm>
  );
}

export function ScheduleRuleForm({ item, locked, categories, today, busy, onClose, onSave }: CommonProps & {
  item?: ScheduleRule; categories: MoneyCategory[]; today: string; locked: boolean;
}) {
  const [kind, setKind] = useState<CashKind>(item?.kind ?? 'EXPENSE');
  const allowed = categories.filter((cat) => cat.kind === kind && (!cat.is_archived || cat.id === item?.category_id));
  return (
    <PlanForm title={item ? 'Sửa lịch định kỳ' : 'Thêm lịch định kỳ'} busy={busy} onClose={onClose} disabled={!allowed.length}
      onSave={async (fields) => {
        const name = planText(fields, 'name');
        const category_id = planText(fields, 'category');
        const amount = parseMoneyAmount(planText(fields, 'amount'));
        const cadence = (locked && item ? item.cadence : planText(fields, 'cadence')) as ScheduleCadence;
        const start_on = locked && item ? item.start_on : planText(fields, 'start');
        const end_on = planText(fields, 'end') || null;
        if (!name || !category_id || amount === null || !isMoneyDate(start_on) || (end_on && (!isMoneyDate(end_on) || end_on < start_on))) {
          throw new Error('Kiểm tra tên lịch, số tiền, danh mục và ngày bắt đầu hoặc kết thúc.');
        }
        await onSave({ type: 'save-rule', id: item?.id, draft: { name, category_id, amount, kind, cadence, start_on, end_on } });
      }}>
      <Input name="name" label="Tên khoản thu chi" placeholder="Ví dụ Tiền thuê nhà" defaultValue={item?.name} maxLength={100} required />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Loại thu chi" value={kind} disabled={locked} onChange={(event) => setKind(event.target.value as CashKind)}>
          <option value="EXPENSE">Chi định kỳ</option><option value="INCOME">Thu định kỳ</option>
        </Select>
        <Select key={kind} name="category" label="Danh mục giao dịch" defaultValue={allowed.find((cat) => cat.id === item?.category_id)?.id ?? allowed[0]?.id ?? ''} required>
          <option value="" disabled>Chọn danh mục</option>
          {allowed.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}{cat.is_archived ? ' · Đã lưu trữ' : ''}</option>)}
        </Select>
        <Input name="amount" label="Số tiền dự kiến (₫)" inputMode="numeric" maxLength={18} defaultValue={item?.amount} required />
        <Select name="cadence" label="Lặp lại" defaultValue={item?.cadence ?? 'MONTH'} disabled={locked}>
          {Object.entries(SCHEDULE_CADENCES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        <Input name="start" label="Kỳ đầu tiên" type="date" defaultValue={item?.start_on ?? today} min="1900-01-01" max="9999-12-31" disabled={locked} required />
        <Input name="end" label="Ngày kết thúc (tùy chọn)" type="date" defaultValue={item?.end_on ?? ''} min="1900-01-01" max="9999-12-31" />
      </div>
      <p className="text-xs text-text-muted">{locked ? 'Lịch đã có kỳ được xử lý. Bạn có thể sửa số tiền hoặc đặt ngày kết thúc; lịch mới có thể dùng tần suất khác.' : 'Chọn kỳ chưa xử lý đầu tiên. Nếu tháng ngắn hơn, lịch dùng ngày cuối tháng rồi trở lại ngày gốc ở tháng sau.'}</p>
      {!allowed.length && <p className="text-sm text-text-muted">Tạo danh mục phù hợp trong Sổ giao dịch trước khi lưu lịch.</p>}
    </PlanForm>
  );
}

export function ResolveScheduleForm({ occurrence, today, requestId, categories, busy, onClose, onSave }: CommonProps & {
  occurrence: ScheduledOccurrence; today: string; requestId: string; categories: MoneyCategory[];
}) {
  const { rule, dueOn } = occurrence;
  const [method, setMethod] = useState<'CREATE' | 'LINK'>('CREATE');
  const [day, setDay] = useState(dueOn <= today ? dueOn : today);
  const [linked, setLinked] = useState('');
  const linkable = useScheduleLinkable(day, rule.kind, method === 'LINK' && isMoneyDate(day));
  const activeCategory = categories.some((cat) => cat.id === rule.category_id && !cat.is_archived);

  return (
    <PlanForm title={`Ghi nhận · ${rule.name}`} busy={busy} onClose={onClose} submitLabel="Xác nhận"
      disabled={method === 'LINK' ? !linked || !linkable.isSuccess : !activeCategory}
      onSave={async (fields) => {
        if (method === 'LINK') {
          await onSave({ type: 'resolve', ruleId: rule.id, dueOn, action: 'LINK', entryId: linked });
          return;
        }
        const paidOn = planText(fields, 'paid');
        const amount = parseMoneyAmount(planText(fields, 'amount'));
        if (!isMoneyDate(paidOn) || paidOn > today || amount === null) throw new Error('Nhập ngày thực hiện và số tiền hợp lệ.');
        await onSave({ type: 'resolve', ruleId: rule.id, dueOn, action: 'CREATE', entryId: requestId, amount, paidOn });
      }}>
      <p className="text-sm text-text-secondary">Kỳ {calendarDateLabel(dueOn)} · Dự kiến {formatMoney(rule.amount)}</p>
      <div role="group" aria-label="Cách ghi nhận" className="flex flex-wrap gap-1.5">
        <Button type="button" size="sm" variant={method === 'CREATE' ? 'secondary' : 'outline'} aria-pressed={method === 'CREATE'} onClick={() => setMethod('CREATE')}>Ghi giao dịch mới</Button>
        <Button type="button" size="sm" variant={method === 'LINK' ? 'secondary' : 'outline'} aria-pressed={method === 'LINK'} onClick={() => setMethod('LINK')}>Ghép giao dịch đã có</Button>
      </div>
      {method === 'CREATE' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input name="paid" label="Ngày thực hiện" type="date" min="1900-01-01" max={today} defaultValue={today} required />
          <Input name="amount" label="Số tiền thực tế (₫)" inputMode="numeric" maxLength={18} defaultValue={rule.amount} required />
          {!activeCategory && <p className="text-sm text-text-muted">Danh mục đã lưu trữ. Sửa lịch để chọn danh mục còn hoạt động.</p>}
        </div>
      ) : (
        <div className="space-y-2">
          <Input label="Ngày giao dịch" type="date" min="1900-01-01" max={today} value={day}
            onChange={(event) => { setDay(event.target.value); setLinked(''); }} />
          <Select label="Giao dịch đã ghi" value={linked} onChange={(event) => setLinked(event.target.value)}>
            <option value="">Chọn giao dịch</option>
            {linkable.data?.map((entry) => <option key={entry.id} value={entry.id}>
              {entry.note || categories.find((cat) => cat.id === entry.category_id)?.name || 'Giao dịch'} · {formatMoney(entry.amount)}
            </option>)}
          </Select>
          {linkable.isError ? <p role="alert" className="text-sm text-destructive">{linkable.error.message}</p>
            : linkable.isSuccess && !linkable.data.length && <p className="text-sm text-text-muted">Ngày này chưa có giao dịch phù hợp để ghép.</p>}
        </div>
      )}
    </PlanForm>
  );
}
