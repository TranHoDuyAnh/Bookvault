import type { NotificationReminder } from '@/types/database';
import { parseISO } from 'date-fns';
import { getImportantDates } from './importantDates';
import { formatDaysLabel, importantDateReminders } from '@/lib/dates';
import { calendarDateLabel, vietnamDateKey } from '@/lib/vietnamCalendar';
import { getMaintenanceItems } from './maintenance';
import { evaluateMaintenanceItem, formatDueCountdown } from '@/lib/maintenance';

export async function getGlobalNotifications(userId: string): Promise<NotificationReminder[]> {
  const notifications: NotificationReminder[] = [];
  const today = parseISO(vietnamDateKey());

  // Check Upcoming Important Dates
  try {
    const dates = await getImportantDates(userId);
    for (const { entry, date, days } of importantDateReminders(dates, today, 'bell')) {
      notifications.push({
        id: `date_${entry.id}_${date}`,
        type: 'IMPORTANT_DATE',
        title: entry.title,
        description: `${formatDaysLabel(days)} · ${calendarDateLabel(date)}${entry.person_name ? ` · ${entry.person_name}` : ''}`,
        dueDate: date,
        severity: days === 0 ? 'urgent' : 'warning',
        linkHref: '/app/dates#date-agenda',
        actionText: 'Xem lịch',
      });
    }
  } catch (err) {
    console.error('Error checking important dates notification:', err);
  }

  // Check Life Maintenance due/overdue items
  try {
    const maintenanceItems = await getMaintenanceItems(userId);
    maintenanceItems.forEach((item) => {
      const evaluated = evaluateMaintenanceItem(item, today);
      if (evaluated.urgency === 'OVERDUE') {
        notifications.push({
          id: `maint_${item.id}`,
          type: 'MAINTENANCE_OVERDUE',
          title: `Quá hạn: ${item.title}`,
          description: `${formatDueCountdown(evaluated.daysUntilDue, evaluated.isOdoDue)} · ${calendarDateLabel(item.next_due_at.slice(0, 10))}`,
          dueDate: item.next_due_at,
          severity: 'urgent',
          linkHref: '/app/maintenance',
          actionText: 'Xử lý ngay',
        });
      } else if (evaluated.urgency === 'DUE_SOON') {
        notifications.push({
          id: `maint_${item.id}`,
          type: 'MAINTENANCE_DUE_SOON',
          title: `Sắp đến hạn: ${item.title}`,
          description: `${formatDueCountdown(evaluated.daysUntilDue, evaluated.isOdoDue)} · ${calendarDateLabel(item.next_due_at.slice(0, 10))}`,
          dueDate: item.next_due_at,
          severity: 'warning',
          linkHref: '/app/maintenance',
          actionText: 'Xem chi tiết',
        });
      }
    });
  } catch (err) {
    console.error('Error checking maintenance notifications:', err);
  }

  // Sort: urgent first, then warning, then info
  const severityRank: Record<string, number> = { urgent: 0, warning: 1, info: 2 };
  notifications.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  return notifications;
}
