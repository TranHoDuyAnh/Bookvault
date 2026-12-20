'use client';

import { useState } from 'react';
import { CalendarClock, Plus, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SCHEDULE_CADENCES, type ScheduledOccurrence } from '@/lib/financialCashflow';
import { formatMoney } from '@/lib/money';
import { calendarDateLabel } from '@/lib/vietnamCalendar';
import type { ScheduleEvent, ScheduleRule } from '@/types/financialCashflow';

export function RecurringSchedule({ today, rules, events, occurrences, onEdit, onDelete, onResolve, onSkip, onUndo }: {
  today: string;
  rules: ScheduleRule[];
  events: ScheduleEvent[];
  occurrences: ScheduledOccurrence[];
  onEdit: (rule?: ScheduleRule) => void;
  onDelete: (rule: ScheduleRule) => void;
  onResolve: (occurrence: ScheduledOccurrence) => void;
  onSkip: (occurrence: ScheduledOccurrence) => void;
  onUndo: (event: ScheduleEvent) => void;
}) {
  const [limit, setLimit] = useState(8);
  const [historyLimit, setHistoryLimit] = useState(8);
  const ruleNames = new Map(rules.map(({ id, name }) => [id, name]));
  const processedRules = new Set(events.map(({ rule_id }) => rule_id));
  return (
    <section aria-labelledby="cash-schedule-title" className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="cash-schedule-title" className="flex items-center gap-1.5 font-bold"><CalendarClock aria-hidden="true" className="size-4 text-text-muted" /> Lịch thu chi định kỳ</h2>
        <Button type="button" variant="outline" size="sm" onClick={() => onEdit()}><Plus aria-hidden="true" className="size-4" /> Thêm lịch định kỳ</Button>
      </div>
      {occurrences.length ? (
        <ul aria-label="Các kỳ cần theo dõi" className="divide-y divide-border rounded-xl border border-border px-2.5">
          {occurrences.slice(0, limit).map((occurrence) => {
            const { rule, dueOn } = occurrence;
            return (
              <li key={`${rule.id}:${dueOn}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
                <div className="min-w-0 space-y-1">
                  <p className="wrap-break-word text-sm font-semibold">{rule.name}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-text-secondary">
                    <Badge variant={rule.kind === 'INCOME' ? 'success' : 'secondary'}>{rule.kind === 'INCOME' ? 'Thu' : 'Chi'}</Badge>
                    <time dateTime={dueOn}>{calendarDateLabel(dueOn)}</time>
                    <span>{formatMoney(rule.amount)}</span>
                    {dueOn < today && <Badge variant="warning">Quá hạn</Badge>}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Button type="button" variant="ghost" size="sm" onClick={() => onSkip(occurrence)}>Bỏ qua kỳ</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => onResolve(occurrence)}>Ghi nhận</Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="rounded-xl bg-secondary p-3 text-sm text-text-secondary">Chưa có kỳ nào cần theo dõi trong khoảng dự báo.</p>}
      {occurrences.length > limit && <Button type="button" variant="ghost" size="sm" onClick={() => setLimit(limit + 8)}>Xem thêm kỳ</Button>}

      {rules.length > 0 && (
        <details className="rounded-xl border border-border px-3">
          <summary className="min-h-10 cursor-pointer py-2.5 text-sm font-semibold">Lịch đã thiết lập ({rules.length})</summary>
          <ul className="divide-y divide-border pb-2">
            {rules.map((rule) => (
              <li key={rule.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0 text-sm">
                  <p className="wrap-break-word font-semibold">{rule.name}</p>
                  <p className="text-xs text-text-muted">{SCHEDULE_CADENCES[rule.cadence]} · {formatMoney(rule.amount)}
                    {rule.end_on && ` · Đến ${calendarDateLabel(rule.end_on)}`}</p>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" type="button" variant="outline" aria-label={`Sửa lịch ${rule.name}`} onClick={() => onEdit(rule)}>Sửa</Button>
                  {!processedRules.has(rule.id) && <Button size="sm" type="button" variant="ghost" aria-label={`Xóa lịch ${rule.name}`} onClick={() => onDelete(rule)}>Xóa</Button>}
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      {events.length > 0 && (
        <details className="rounded-xl border border-border px-3">
          <summary className="min-h-10 cursor-pointer py-2.5 text-sm font-semibold">Kỳ đã xử lý ({events.length})</summary>
          <ul className="divide-y divide-border pb-2">
            {events.slice(0, historyLimit).map((event) => (
              <li key={`${event.rule_id}:${event.due_on}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0 text-sm">
                  <p className="wrap-break-word font-semibold">{ruleNames.get(event.rule_id)}</p>
                  <p className="text-xs text-text-muted">Kỳ {calendarDateLabel(event.due_on)} · {event.status === 'SKIPPED' ? 'Đã bỏ qua' : `Đã ghi ${formatMoney(event.amount ?? 0)}`}
                    {event.entry_date && ` ngày ${calendarDateLabel(event.entry_date)}`}</p>
                </div>
                <Button size="sm" type="button" variant="ghost" onClick={() => onUndo(event)}>
                  <RotateCcw aria-hidden="true" className="size-3.5" /> {event.status === 'SKIPPED' ? 'Khôi phục kỳ' : 'Bỏ liên kết'}
                </Button>
              </li>
            ))}
          </ul>
          {events.length > historyLimit && <Button type="button" variant="ghost" size="sm" onClick={() => setHistoryLimit(historyLimit + 8)}>Xem thêm lịch sử</Button>}
        </details>
      )}
    </section>
  );
}
