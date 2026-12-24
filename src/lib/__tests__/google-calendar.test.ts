import assert from 'node:assert/strict';
import { it } from 'node:test';
import { calendarEventTime, calendarNowAndNext, calendarRange, eventsOnDay, type CalendarEvent } from '../google-calendar/dates.ts';
import {
  CalendarReconnectError, exchangeCalendarCode, getCalendarConnection, googleCalendarConfig, loadCalendarEvents,
  oauthCookieOptions, removeCalendarConnection, saveCalendarConnection, startGoogleAuthorization,
} from '../google-calendar/server.ts';

it('queries a padded calendar month in Vietnam time and rejects invalid months', () => {
  assert.deepEqual(calendarRange('2028-02'), {
    timeMin: '2028-01-30T17:00:00.000Z',
    timeMax: '2028-03-01T17:00:00.000Z',
  });
  assert.equal(calendarRange('2028-13'), null);
  assert.equal(calendarRange('2028-2'), null);
  assert.equal(calendarRange(null), null);
});

it('keeps all-day dates fixed and clips timed events to the selected Vietnam day', () => {
  const events: CalendarEvent[] = [
    { id: 'night', title: 'Lịch qua đêm', allDay: false, start: '2027-01-31T16:45:00Z', end: '2027-01-31T17:15:00Z', url: null },
    { id: 'trip', title: 'Chuyến đi', allDay: true, start: '2027-01-31', end: '2027-02-02', url: null },
    { id: 'midnight', title: 'Kết thúc đúng nửa đêm', allDay: false, start: '2027-01-31T16:45:00Z', end: '2027-01-31T17:00:00Z', url: null },
  ];
  const day = '2027-02-01';
  assert.deepEqual(eventsOnDay(events, day).map((event) => [event.id, calendarEventTime(event, day)]), [
    ['trip', 'Cả ngày'],
    ['night', '00:00 – 00:15'],
  ]);
  assert.deepEqual(eventsOnDay(events, '2027-02-02'), []);
});

it('rolls the compact agenda forward when a slot ends and keeps all-day events separate', () => {
  const day = '2027-02-01';
  const timed = (id: string, start: string, end: string): CalendarEvent => ({
    id, title: id, allDay: false, start: `${day}T${start}:00+07:00`, end: `${day}T${end}:00+07:00`, url: null,
  });
  const events = eventsOnDay([
    timed('focus', '08:00', '11:45'),
    timed('lunch', '11:45', '12:30'),
    timed('meeting', '13:00', '14:00'),
    { id: 'holiday', title: 'Holiday', allDay: true, start: day, end: '2027-02-02', url: null },
  ], day);
  const preview = (time: string) => calendarNowAndNext(events, Date.parse(`${day}T${time}:00+07:00`));
  assert.deepEqual(preview('11:44').slots.map(({ event, active }) => [event.id, active]), [['focus', true], ['lunch', false]]);
  assert.deepEqual(preview('11:45').slots.map(({ event, active }) => [event.id, active]), [['lunch', true], ['meeting', false]]);
  assert.deepEqual(preview('14:00').slots, []);
  assert.deepEqual(preview('14:00').allDay.map((event) => event.id), ['holiday']);
});

it('exchanges a code, stores an account-bound credential and pages through primary calendar events', async (t) => {
  const env = {
    GOOGLE_CALENDAR_CLIENT_ID: 'test-client',
    GOOGLE_CALENDAR_CLIENT_SECRET: 'test-secret',
    AUTH_GOOGLE_ID: 'existing-client',
    AUTH_GOOGLE_SECRET: 'existing-secret',
    GOOGLE_CALENDAR_REDIRECT_URI: 'https://homebase.example/api/google-calendar/callback',
    GOOGLE_CALENDAR_TOKEN_KEY: '01'.repeat(32),
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-key',
  };
  const previous = Object.entries(env).map(([name]) => [name, process.env[name]] as const);
  Object.assign(process.env, env);
  t.after(() => {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  const config = googleCalendarConfig();
  assert.ok(config);
  assert.equal(config.clientId, 'test-client');
  delete process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  assert.equal(googleCalendarConfig(), null);
  delete process.env.GOOGLE_CALENDAR_CLIENT_ID;
  assert.equal(googleCalendarConfig()?.clientId, 'existing-client');
  assert.equal(googleCalendarConfig()?.clientSecret, 'existing-secret');
  const oauth = startGoogleAuthorization(config);
  assert.match(oauth.url.searchParams.get('scope') ?? '', /calendar\.events\.owned\.readonly$/);
  assert.equal(oauth.url.searchParams.get('access_type'), 'offline');
  assert.equal(oauth.url.searchParams.get('state'), oauth.state);
  assert.equal(oauth.url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(oauthCookieOptions(config).secure, true);

  let databaseToken: string | undefined;
  let revoked = false;
  let colorsUnavailable = false;
  t.mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
    const url = new URL(input);
    if (url.hostname === 'oauth2.googleapis.com') {
      const body = new URLSearchParams(String(init?.body));
      if (body.get('grant_type') === 'authorization_code') {
        assert.equal(body.get('code_verifier'), oauth.verifier);
        return Response.json({ access_token: 'first-access', refresh_token: 'test-refresh' });
      }
      assert.equal(body.get('refresh_token'), 'test-refresh');
      return revoked ? Response.json({ error: 'invalid_grant' }, { status: 400 }) : Response.json({ access_token: 'new-access' });
    }

    if (url.hostname === 'test.supabase.co') {
      assert.equal(url.pathname, '/rest/v1/google_calendar_connections');
      if (init?.method === 'POST') {
        const row = JSON.parse(String(init.body));
        assert.equal(row.user_id, 'homebase-user');
        assert.ok(!row.refresh_token_ciphertext.includes('test-refresh'));
        databaseToken = row.refresh_token_ciphertext;
        return new Response(null, { status: 201 });
      }
      assert.equal(url.searchParams.get('user_id'), 'eq.homebase-user');
      if (init?.method === 'DELETE') {
        assert.equal(url.searchParams.get('refresh_token_ciphertext'), `eq.${databaseToken}`);
        databaseToken = undefined;
        return new Response(null, { status: 204 });
      }
      return Response.json(databaseToken ? [{ refresh_token_ciphertext: databaseToken }] : []);
    }

    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer new-access');
    if (url.pathname === '/calendar/v3/colors') {
      if (colorsUnavailable) return new Response(null, { status: 503 });
      return Response.json({ event: { 7: { background: '#f4c542' }, 9: { background: '#242659' } } });
    }
    assert.equal(url.href.startsWith('https://www.googleapis.com/calendar/v3/calendars/primary/events?'), true);
    assert.equal(url.searchParams.get('singleEvents'), 'true');
    assert.match(url.searchParams.get('fields') ?? '', /colorId/);
    if (!url.searchParams.has('pageToken')) {
      return Response.json({ nextPageToken: 'next', items: [
        { id: 'removed', status: 'cancelled' },
        { id: 'holiday', summary: 'Ngày nghỉ', colorId: '7', start: { date: '2027-02-01' }, end: { date: '2027-02-02' }, htmlLink: 'https://www.google.com/calendar/event?eid=test' },
      ] });
    }
    assert.equal(url.searchParams.get('pageToken'), 'next');
    return Response.json({ items: [
      { id: 'meeting', colorId: '9', start: { dateTime: '2027-02-01T09:00:00+07:00' }, end: { dateTime: '2027-02-01T10:00:00+07:00' }, htmlLink: 'https://other.example/calendar' },
    ] });
  });

  const refreshToken = await exchangeCalendarCode(config, 'test-code', oauth.verifier);
  await saveCalendarConnection(config, 'homebase-user', refreshToken);
  const encrypted = await getCalendarConnection(config, 'homebase-user');
  const range = calendarRange('2027-02');
  assert.ok(encrypted && range);
  const events = await loadCalendarEvents(config, 'homebase-user', encrypted, range);
  assert.deepEqual(events.map(({ id, allDay, url }) => [id, allDay, url]), [
    ['holiday', true, 'https://www.google.com/calendar/event?eid=test'],
    ['meeting', false, null],
  ]);
  assert.deepEqual(events.map(({ color }) => color), [
    { background: '#f4c542', foreground: '#000000' },
    { background: '#242659', foreground: '#ffffff' },
  ]);
  colorsUnavailable = true;
  assert.deepEqual((await loadCalendarEvents(config, 'homebase-user', encrypted, range)).map(({ id, color }) => [id, color]), [
    ['holiday', undefined],
    ['meeting', undefined],
  ]);
  await assert.rejects(loadCalendarEvents(config, 'another-user', encrypted, range), CalendarReconnectError);
  revoked = true;
  await assert.rejects(loadCalendarEvents(config, 'homebase-user', encrypted, range), CalendarReconnectError);
  await removeCalendarConnection(config, 'homebase-user');
  assert.equal(await getCalendarConnection(config, 'homebase-user'), undefined);
});
