import type { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { calendarRange } from '@/lib/google-calendar/dates';
import {
  CalendarReconnectError, calendarJson, getCalendarConnection, googleCalendarConfig, loadCalendarEvents,
  removeCalendarConnection,
} from '@/lib/google-calendar/server';

export async function GET(request: NextRequest) {
  const config = googleCalendarConfig();
  if (!config) return calendarJson({ connection: 'unavailable' });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return calendarJson({ error: 'Bạn cần đăng nhập lại.' }, 401);

  const month = request.nextUrl.searchParams.get('month');
  const range = calendarRange(month);
  if (month !== null && !range) return calendarJson({ error: 'Tháng không hợp lệ.' }, 400);

  try {
    const token = await getCalendarConnection(config, user.id);
    if (!token) return calendarJson({ connection: 'disconnected' });
    if (!range) return calendarJson({ connection: 'connected' });
    return calendarJson({ connection: 'connected', events: await loadCalendarEvents(config, user.id, token, range) });
  } catch (error) {
    if (error instanceof CalendarReconnectError) return calendarJson({ connection: 'reconnect' });
    return calendarJson({ error: 'Hiện chưa tải được Google Calendar. Bạn thử lại nhé.' }, 502);
  }
}

export async function DELETE(request: NextRequest) {
  const config = googleCalendarConfig();
  if (!config) return calendarJson({ connection: 'unavailable' }, 503);
  if (request.headers.get('origin') !== config.redirect.origin) return calendarJson({ error: 'Invalid origin' }, 403);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return calendarJson({ error: 'Bạn cần đăng nhập lại.' }, 401);

  try {
    await removeCalendarConnection(config, user.id);
    return calendarJson({ connection: 'disconnected' });
  } catch {
    return calendarJson({ error: 'Chưa ngắt được kết nối. Bạn thử lại nhé.' }, 502);
  }
}
