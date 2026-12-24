import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { hexToRgb } from '../color.ts';
import { CALENDAR_TIME_ZONE, type CalendarEvent } from './dates.ts';

const scope = 'https://www.googleapis.com/auth/calendar.events.owned.readonly';
const tokenUrl = 'https://oauth2.googleapis.com/token';
const callbackPath = '/api/google-calendar/callback';
const privateHeaders = { 'Cache-Control': 'private, no-store' };

export function googleCalendarConfig() {
  const { GOOGLE_CALENDAR_CLIENT_ID: calendarClientId, GOOGLE_CALENDAR_CLIENT_SECRET: calendarClientSecret,
    AUTH_GOOGLE_ID: existingClientId, AUTH_GOOGLE_SECRET: existingClientSecret,
    GOOGLE_CALENDAR_REDIRECT_URI: callback, GOOGLE_CALENDAR_TOKEN_KEY: tokenKey,
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl, SUPABASE_SERVICE_ROLE_KEY: supabaseKey } = process.env;
  const [clientId, clientSecret] = calendarClientId || calendarClientSecret
    ? [calendarClientId, calendarClientSecret]
    : [existingClientId, existingClientSecret];
  if (!clientId || !clientSecret || !callback || !tokenKey || !supabaseUrl || !supabaseKey || !/^[a-fA-F0-9]{64}$/.test(tokenKey)) return null;
  const redirect = URL.parse(callback);
  if (!redirect || redirect.pathname !== callbackPath || redirect.search || redirect.hash
    || redirect.username || redirect.password
    || (redirect.protocol !== 'https:' && !(redirect.protocol === 'http:' && redirect.hostname === 'localhost'))) return null;
  return { clientId, clientSecret, redirect, key: Buffer.from(tokenKey, 'hex'), supabaseUrl, supabaseKey };
}

type Config = NonNullable<ReturnType<typeof googleCalendarConfig>>;

export function oauthCookieName(config: Config) {
  return config.redirect.protocol === 'https:' ? '__Host-homebase-google-calendar-oauth' : 'homebase-google-calendar-oauth';
}

export function oauthCookieOptions(config: Config) {
  return { httpOnly: true, sameSite: 'lax' as const, secure: config.redirect.protocol === 'https:', path: '/', maxAge: 600 };
}

export function calendarJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: privateHeaders });
}

export function settingsUrl(config: Config, result: string) {
  const url = new URL('/app/settings#google-calendar', config.redirect);
  url.searchParams.set('google-calendar', result);
  return url;
}

export function startGoogleAuthorization(config: Config) {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirect.href, response_type: 'code',
    scope, access_type: 'offline', prompt: 'consent select_account', state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  }).toString();
  return { url, state, verifier };
}

interface GoogleToken {
  access_token?: string;
  refresh_token?: string;
  scope?: string;
  error?: string;
}

export class CalendarReconnectError extends Error {}

async function requestToken(config: Config, params: Record<string, string>) {
  const response = await fetch(tokenUrl, {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, ...params }),
  });
  const data: GoogleToken = await response.json();
  if (!response.ok && data.error === 'invalid_grant') throw new CalendarReconnectError();
  if (!response.ok || !data.access_token) throw new Error('Google token request failed');
  if (data.scope && !data.scope.split(' ').includes(scope)) throw new CalendarReconnectError();
  return { accessToken: data.access_token, refreshToken: data.refresh_token };
}

export async function exchangeCalendarCode(config: Config, code: string, verifier: string) {
  const token = await requestToken(config, {
    grant_type: 'authorization_code', redirect_uri: config.redirect.href, code, code_verifier: verifier,
  });
  if (!token.refreshToken) throw new CalendarReconnectError();
  return token.refreshToken;
}

function credentials(config: Config) {
  return createClient(config.supabaseUrl, config.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  }).from('google_calendar_connections');
}

export async function getCalendarConnection(config: Config, userId: string) {
  const { data, error } = await credentials(config).select('refresh_token_ciphertext').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Google Calendar connection lookup failed');
  return data?.refresh_token_ciphertext as string | undefined;
}

export async function saveCalendarConnection(config: Config, userId: string, refreshToken: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', config.key, iv);
  cipher.setAAD(Buffer.from(userId));
  const ciphertext = Buffer.concat([cipher.update(refreshToken, 'utf8'), cipher.final()]);
  const encrypted = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url');
  const { error } = await credentials(config).upsert({
    user_id: userId, refresh_token_ciphertext: encrypted,
  });
  if (error) throw new Error('Google Calendar connection write failed');
}

function decryptRefreshToken(config: Config, userId: string, encrypted: string) {
  const bytes = Buffer.from(encrypted, 'base64url');
  try {
    const decipher = createDecipheriv('aes-256-gcm', config.key, bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(userId));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    throw new CalendarReconnectError();
  }
}

export async function removeCalendarConnection(config: Config, userId: string) {
  const encrypted = await getCalendarConnection(config, userId);
  if (!encrypted) return;
  const { error } = await credentials(config).delete().eq('user_id', userId).eq('refresh_token_ciphertext', encrypted);
  if (error) throw new Error('Google Calendar connection deletion failed');
}

interface GoogleEvent {
  id: string;
  summary?: string;
  status?: string;
  colorId?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
}

type GoogleEventColors = Record<string, { background?: string }>;

async function loadEventColors(accessToken: string): Promise<GoogleEventColors> {
  try {
    const response = await fetch('https://www.googleapis.com/calendar/v3/colors', {
      cache: 'no-store', signal: AbortSignal.timeout(2500), headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) return {};
    const data: { event?: GoogleEventColors } = await response.json();
    return data.event ?? {};
  } catch {
    return {};
  }
}

function eventColor(colors: GoogleEventColors, id: string | undefined): CalendarEvent['color'] {
  const background = id ? colors[id]?.background : undefined;
  if (!background || !/^#[a-f0-9]{6}$/i.test(background)) return undefined;
  const [r, g, b] = hexToRgb(background).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return { background, foreground: luminance > 0.179 ? '#000000' : '#ffffff' };
}

function normalizeEvent(event: GoogleEvent, colors: GoogleEventColors): CalendarEvent | null {
  if (!event.id || event.status === 'cancelled') return null;
  const allDay = !!event.start?.date;
  const start = allDay ? event.start?.date : event.start?.dateTime;
  const end = allDay ? event.end?.date : event.end?.dateTime;
  if (!start || !end || (!allDay && (!Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end))))) return null;
  const link = event.htmlLink && URL.parse(event.htmlLink);
  const isCalendarLink = link && (link.hostname === 'calendar.google.com'
    || (link.hostname === 'www.google.com' && link.pathname.startsWith('/calendar/')));
  return {
    id: event.id, allDay, start, end, title: event.summary?.trim() || 'Sự kiện không có tiêu đề',
    url: isCalendarLink && link.protocol === 'https:' ? link.href : null,
    color: eventColor(colors, event.colorId),
  };
}

export async function loadCalendarEvents(config: Config, userId: string, encrypted: string, range: { timeMin: string; timeMax: string }) {
  const { accessToken } = await requestToken(config, {
    grant_type: 'refresh_token', refresh_token: decryptRefreshToken(config, userId, encrypted),
  });
  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  url.search = new URLSearchParams({
    ...range, singleEvents: 'true', orderBy: 'startTime', timeZone: CALENDAR_TIME_ZONE,
    maxResults: '2500', fields: 'nextPageToken,items(id,summary,status,colorId,htmlLink,start(date,dateTime),end(date,dateTime))',
  }).toString();
  const events: GoogleEvent[] = [];
  let colors: Promise<GoogleEventColors> | undefined;
  for (let page = 0; page < 5; page++) {
    const response = await fetch(url, {
      cache: 'no-store', signal: AbortSignal.timeout(8000), headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (response.status === 401) throw new CalendarReconnectError();
    if (!response.ok) throw new Error('Google Calendar event request failed');
    const data: { items?: GoogleEvent[]; nextPageToken?: string } = await response.json();
    const items = data.items ?? [];
    for (const item of items) events.push(item);
    if (!colors && items.some((event) => event.colorId && event.status !== 'cancelled')) {
      colors = loadEventColors(accessToken);
    }
    if (!data.nextPageToken) {
      const palette = await colors ?? {};
      return events.flatMap((item) => {
        const event = normalizeEvent(item, palette);
        return event ? [event] : [];
      });
    }
    url.searchParams.set('pageToken', data.nextPageToken);
  }
  throw new Error('Google Calendar returned too many event pages');
}
