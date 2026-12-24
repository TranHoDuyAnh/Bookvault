import assert from 'node:assert/strict';
import { it } from 'node:test';
import { NextRequest } from 'next/server.js';
import { updateSession } from '../supabase/middleware.ts';

it('keeps refreshed cookies when a returning user is redirected from login', async (t) => {
  t.mock.method(globalThis, 'fetch', (input: string) => {
    if (input === 'https://test.supabase.co/auth/v1/token?grant_type=refresh_token') {
      return Promise.resolve(Response.json({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        token_type: 'bearer',
        expires_in: 3600,
        user: { id: 'test-user' },
      }));
    }
    assert.equal(input, 'https://test.supabase.co/auth/v1/user');
    return Promise.resolve(Response.json({ id: 'test-user' }));
  });

  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-key';
  t.after(() => {
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  const expiredSession = Buffer.from(JSON.stringify({
    access_token: 'old-access',
    refresh_token: 'old-refresh',
    expires_at: 1,
  })).toString('base64url');
  const request = new NextRequest('https://homebase.example/login', {
    headers: { cookie: `sb-test-auth-token=base64-${expiredSession}` },
  });

  const response = await updateSession(request);

  assert.equal(response.headers.get('location'), 'https://homebase.example/app/today');
  const refreshedCookie = response.cookies.get('sb-test-auth-token');
  assert.ok(refreshedCookie);
  const session = JSON.parse(Buffer.from(refreshedCookie.value.slice('base64-'.length), 'base64url').toString());
  assert.equal(session.refresh_token, 'new-refresh');
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
});
