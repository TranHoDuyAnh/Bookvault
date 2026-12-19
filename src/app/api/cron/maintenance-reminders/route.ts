import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { parseISO } from 'date-fns';
import { formatDaysLabel, importantDateReminders } from '@/lib/dates';
import { vietnamDateKey } from '@/lib/vietnamCalendar';
import { evaluateMaintenanceItem, formatDueCountdown } from '@/lib/maintenance';
import { ensureVapidConfigured, sendWebPush } from '@/lib/pushServer';
import type { ImportantDate, MaintenanceItem } from '@/types/database';

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!cronSecret) {
    return NextResponse.json(
      { error: 'Missing CRON_SECRET' },
      { status: 500 }
    );
  }

  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const vapid = ensureVapidConfigured();
  if (!vapid.ok) {
    return NextResponse.json(
      { error: vapid.error || 'Missing VAPID keys' },
      { status: 500 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: 'Missing SUPABASE_SERVICE_ROLE_KEY' },
      { status: 500 }
    );
  }

  const admin = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: subscriptions, error: subError } = await admin
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth');

  if (subError) {
    return NextResponse.json({ error: subError.message }, { status: 500 });
  }

  if (!subscriptions || subscriptions.length === 0) {
    return NextResponse.json({ ok: true, usersNotified: 0, sent: 0 });
  }

  const subsByUser = new Map<string, typeof subscriptions>();
  for (const sub of subscriptions) {
    const list = subsByUser.get(sub.user_id) || [];
    list.push(sub);
    subsByUser.set(sub.user_id, list);
  }

  const todayHcmcIso = vietnamDateKey();
  const today = parseISO(todayHcmcIso);
  let usersNotified = 0;
  let sent = 0;

  for (const [userId, userSubs] of subsByUser.entries()) {
    const [{ data: maintRows }, { data: dateRows }, { data: habitRows }, { data: logRows }] = await Promise.all([
      admin
        .from('maintenance_items')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true),
      admin.from('important_dates').select('*').eq('user_id', userId),
      admin
        .from('rhythm_habits')
        .select('id, title')
        .eq('user_id', userId)
        .eq('is_active', true),
      admin
        .from('rhythm_logs')
        .select('habit_id')
        .eq('user_id', userId)
        .eq('log_date', todayHcmcIso),
    ]);

    const loggedHabitIds = new Set(
      ((logRows || []) as Array<{ habit_id: string }>).map((l) => l.habit_id)
    );
    const pendingHabits = ((habitRows || []) as Array<{ id: string; title: string }>).filter(
      (h) => !loggedHabitIds.has(h.id)
    );

    const dueMaint = ((maintRows || []) as MaintenanceItem[])
      .map((item) => evaluateMaintenanceItem(item, today))
      .filter((e) => e.urgency === 'OVERDUE' || e.urgency === 'DUE_SOON')
      .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

    const upcomingDates = importantDateReminders((dateRows || []) as ImportantDate[], today, 'push');

    const totalCount = dueMaint.length + upcomingDates.length + (pendingHabits.length > 0 ? 1 : 0);
    if (totalCount === 0) continue;

    const snippets: string[] = [];
    dueMaint.slice(0, 2).forEach((e) => {
      snippets.push(
        `${e.item.title} (${formatDueCountdown(e.daysUntilDue, e.isOdoDue)})`
      );
    });
    upcomingDates.slice(0, 2).forEach(({ entry, days }) => {
      snippets.push(`${entry.title} (${formatDaysLabel(days)})`);
    });

    if (pendingHabits.length > 0) {
      snippets.push(`${pendingHabits.length} thói quen chưa check-in`);
    }

    const extraCount = totalCount - snippets.length;
    const bodyText =
      snippets.join(' • ') +
      (extraCount > 0 ? ` và ${extraCount} nhắc nhở khác` : '');

    // One digest per day; the Today page shows everything in one place.
    const targetUrl = upcomingDates.length > 0 && !dueMaint.length && !pendingHabits.length ? '/app/dates#date-agenda' : '/app/today';

    const payload = {
      title: `HomeBase • Hôm nay có ${totalCount} mục cần chú ý`,
      body: bodyText,
      url: targetUrl,
      tag: 'homebase-daily-reminders',
      badgeCount: dueMaint.filter((e) => e.daysUntilDue <= 0).length,
    };

    let userSent = false;
    for (const sub of userSubs) {
      const res = await sendWebPush(sub, payload);
      if (res.ok) {
        sent += 1;
        userSent = true;
      } else if (res.expired) {
        await admin.from('push_subscriptions').delete().eq('id', sub.id);
      }
    }
    if (userSent) usersNotified += 1;
  }

  return NextResponse.json({ ok: true, usersNotified, sent });
}
