import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  CalendarReconnectError, calendarJson, exchangeCalendarCode, googleCalendarConfig, oauthCookieName,
  oauthCookieOptions, saveCalendarConnection, settingsUrl,
} from '@/lib/google-calendar/server';

export async function GET(request: NextRequest) {
  const config = googleCalendarConfig();
  if (!config) return calendarJson({ connection: 'unavailable' }, 503);

  const cookie = oauthCookieName(config);
  const finish = (url: URL, clearCookie: boolean) => {
    const response = NextResponse.redirect(url, {
      headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
    });
    if (clearCookie) response.cookies.set(cookie, '', { ...oauthCookieOptions(config), maxAge: 0 });
    return response;
  };
  const toSettings = (result: string, clearCookie = true) => finish(settingsUrl(config, result), clearCookie);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [owner, state, verifier] = request.cookies.get(cookie)?.value.split('.') ?? [];
  const stateMatches = !!state && state === request.nextUrl.searchParams.get('state');
  if (!user) {
    const login = new URL('/login', config.redirect);
    login.searchParams.set('redirect', '/app/settings?google-calendar=expired#google-calendar');
    return finish(login, stateMatches);
  }
  if (!stateMatches || !verifier || user.id !== owner) return toSettings('expired', stateMatches);

  if (request.nextUrl.searchParams.get('error') === 'access_denied') return toSettings('denied');
  const code = request.nextUrl.searchParams.get('code');
  if (!code) return toSettings('error');

  try {
    const refreshToken = await exchangeCalendarCode(config, code, verifier);
    await saveCalendarConnection(config, user.id, refreshToken);
    return toSettings('connected');
  } catch (error) {
    return toSettings(error instanceof CalendarReconnectError ? 'permission' : 'error');
  }
}
