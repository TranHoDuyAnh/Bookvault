import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ensureVapidConfigured, sendWebPush } from '@/lib/pushServer';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (typeof body?.endpoint !== 'string' || !body.endpoint) {
    return NextResponse.json({ error: 'Thiếu thông tin đăng ký của thiết bị.' }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Bạn chưa đăng nhập.' }, { status: 401 });
    }

    const { data: subscription, error } = await supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', user.id)
      .eq('endpoint', body.endpoint)
      .maybeSingle();

    if (error) return NextResponse.json({ error: 'Không đọc được đăng ký thông báo.' }, { status: 500 });
    if (!subscription) return NextResponse.json({ error: 'Thiết bị chưa đăng ký. Hãy bật thông báo rồi thử lại.' }, { status: 404 });

    const vapid = ensureVapidConfigured();
    if (!vapid.ok) return NextResponse.json({ error: 'Bản HomeBase này chưa cấu hình thông báo thiết bị.' }, { status: 503 });

    const result = await sendWebPush(subscription, {
      title: 'HomeBase · Thông báo thử',
      body: 'Thiết bị này đã kết nối với thông báo HomeBase.',
      url: '/app/today',
      tag: 'homebase-test',
    });
    if (result.expired) {
      await supabase.from('push_subscriptions').delete().eq('id', subscription.id);
      return NextResponse.json({ error: 'Đăng ký đã hết hạn. Hãy bật thông báo rồi thử lại.' }, { status: 410 });
    }

    return result.ok
      ? NextResponse.json({ ok: true, sent: 1 })
      : NextResponse.json({ error: 'Không gửi được thông báo tới thiết bị.' }, { status: 502 });
  } catch {
    return NextResponse.json({ error: 'Không thể gửi thông báo thử.' }, { status: 500 });
  }
}
