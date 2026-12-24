import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { calendarJson, googleCalendarConfig, oauthCookieName, oauthCookieOptions, startGoogleAuthorization } from '@/lib/google-calendar/server';

export async function POST(request: NextRequest) {
  const config = googleCalendarConfig();
  if (!config) return calendarJson({ connection: 'unavailable' }, 503);
  if (request.headers.get('origin') !== config.redirect.origin) return calendarJson({ error: 'Invalid origin' }, 403);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const login = new URL('/login?redirect=/app/settings', config.redirect);
    return NextResponse.redirect(login, { status: 303, headers: { 'Cache-Control': 'private, no-store' } });
  }

  const { url, state, verifier } = startGoogleAuthorization(config);
  const response = NextResponse.redirect(url, { status: 303, headers: { 'Cache-Control': 'private, no-store' } });
  response.cookies.set(oauthCookieName(config), `${user.id}.${state}.${verifier}`, oauthCookieOptions(config));
  return response;
}
