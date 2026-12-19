import { Bell, Cake, Calendar, Gift, Heart, Pencil, Trash2 } from 'lucide-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { DATE_CATEGORIES, formatDaysLabel, type dateAgenda } from '@/lib/dates';
import { calendarDateLabel, formatLunarFields, vietnamLunarDate } from '@/lib/vietnamCalendar';
import { Button } from '@/components/ui/Button';

const ICONS = { BIRTHDAY: Cake, ANNIVERSARY: Heart, REMINDER: Bell, HOLIDAY: Gift, OTHER: Calendar };

export function ImportantDateCard({
  occurrence, today, onEdit, onDelete,
}: {
  occurrence: ReturnType<typeof dateAgenda>[number];
  today: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { entry, date, reminderDate, years } = occurrence;
  const Icon = ICONS[entry.category];
  const lunar = vietnamLunarDate(date);
  const fromLunar = entry.calendar_system === 'LUNAR' ? vietnamLunarDate(entry.event_date.slice(0, 10)) : null;
  const daysFromToday = differenceInCalendarDays(parseISO(date), parseISO(today));
  const passed = daysFromToday < 0;
  const milestone = years > 0 ? entry.category === 'BIRTHDAY' ? `${years} tuổi` : entry.category === 'ANNIVERSARY' ? `${years} năm` : null : null;

  return (
    <article className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-2.5 border-t border-border py-3 first:border-0">
      <div className="mt-0.5 grid size-9 place-items-center rounded-xl bg-[#f4e8f1] text-[#7a3e66] dark:bg-[#3b2538] dark:text-[#eab7df]"><Icon aria-hidden="true" className="size-4" /></div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <h3 className="min-w-0 wrap-break-word text-sm font-bold text-foreground">{entry.title}</h3>
          {milestone && <span className="text-xs font-semibold text-text-secondary">{milestone}</span>}
        </div>
        <p className="mt-0.5 text-xs text-text-muted">{[DATE_CATEGORIES[entry.category], entry.person_name, entry.is_recurring ? entry.calendar_system === 'LUNAR' ? 'Lặp theo âm lịch' : 'Lặp hằng năm' : 'Một lần'].filter(Boolean).join(' · ')}</p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5 text-xs text-text-secondary">
          <time dateTime={date} className="font-semibold tabular-nums text-foreground">{calendarDateLabel(date)}</time>
          {lunar && <span>· {formatLunarFields(lunar)}</span>}
          {date === today && <span className="font-semibold text-success">· Hôm nay</span>}
          {passed && !entry.is_recurring && <span>· Đã qua</span>}
        </p>
        {fromLunar && lunar && (fromLunar.day !== lunar.day || fromLunar.leap !== lunar.leap) && (
          <p className="mt-1 text-xs text-text-muted">Ngày gốc {formatLunarFields(fromLunar)}.</p>
        )}
        {!passed && (
          <p className="mt-1 flex items-start gap-1.5 text-xs text-text-muted">
            <Bell aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            {reminderDate === null ? 'Tắt nhắc' : reminderDate === date ? 'Nhắc đúng ngày'
              : <span>Nhắc từ <time dateTime={reminderDate} className="tabular-nums">{calendarDateLabel(reminderDate)}</time>{reminderDate <= today ? ' · Đang nhắc' : ''}</span>}
          </p>
        )}
        {entry.notes && <p className="mt-1.5 whitespace-pre-wrap wrap-break-word text-xs text-text-secondary">{entry.notes}</p>}
        <div className="mt-1.5 flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Sửa · ${entry.title}`}><Pencil aria-hidden="true" className="size-3.5" /> Sửa</Button>
          <Button size="sm" variant="ghost" onClick={onDelete} aria-label={`Xoá · ${entry.title}`}><Trash2 aria-hidden="true" className="size-3.5" /> Xoá</Button>
          {daysFromToday > 0 && <span className="ml-auto self-center text-xs tabular-nums text-text-muted">{formatDaysLabel(daysFromToday)}</span>}
        </div>
      </div>
    </article>
  );
}
