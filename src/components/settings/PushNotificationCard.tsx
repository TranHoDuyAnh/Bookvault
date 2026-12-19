'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, CheckCircle2, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationCard() {
  const [status, setStatus] = useState<
    'checking' | 'unsupported' | 'ios-not-installed' | 'denied' | 'disabled' | 'enabled'
  >('checking');
  const [isBusy, setIsBusy] = useState(false);

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

  useEffect(() => {
    let cancelled = false;

    async function checkSupport() {
      if (typeof window === 'undefined') return;

      const isIos =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((navigator as unknown as { standalone?: boolean }).standalone);

      if (isIos && !isStandalone) {
        if (!cancelled) setStatus('ios-not-installed');
        return;
      }

      if (
        !('serviceWorker' in navigator) ||
        !('PushManager' in window) ||
        !('Notification' in window)
      ) {
        if (!cancelled) setStatus('unsupported');
        return;
      }

      if (Notification.permission === 'denied') {
        if (!cancelled) setStatus('denied');
        return;
      }

      try {
        const reg = await navigator.serviceWorker.getRegistration('/sw.js');
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (!cancelled) {
          setStatus(sub ? 'enabled' : 'disabled');
        }
      } catch {
        if (!cancelled) setStatus('disabled');
      }
    }

    void checkSupport();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleEnable = async () => {
    if (!vapidPublicKey) {
      toast.error('Bản HomeBase này chưa cấu hình thông báo thiết bị.');
      return;
    }

    setIsBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        if (permission === 'denied') setStatus('denied');
        else toast.info('Chưa cấp quyền thông báo.');
        return;
      }

      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const existing = await reg.pushManager.getSubscription();
      const keyBytes = urlBase64ToUint8Array(vapidPublicKey);
      const subscription =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes.buffer as ArrayBuffer,
        }));

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription.toJSON()),
      });

      if (!res.ok) {
        if (!existing) await subscription.unsubscribe().catch(() => false);
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Không thể lưu đăng ký thông báo.');
      }

      setStatus('enabled');
      toast.success('Đã bật thông báo đẩy trên thiết bị này!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể bật thông báo.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisable = async () => {
    setIsBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        const response = await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        if (!response.ok) throw new Error('Chưa lưu được thay đổi. Hãy thử tắt lại.');
        await sub.unsubscribe();
      }
      setStatus('disabled');
      toast.success('Đã tắt thông báo trên thiết bị này.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể tắt thông báo.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSendTest = async () => {
    setIsBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const subscription = reg ? await reg.pushManager.getSubscription() : null;
      if (!subscription) {
        setStatus('disabled');
        throw new Error('Thiết bị chưa đăng ký nhận thông báo.');
      }
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404 || res.status === 410) {
        setStatus('disabled');
      }
      if (!res.ok) {
        throw new Error(data.error || `Gửi thử thất bại (HTTP ${res.status}).`);
      }
      toast.success('Đã gửi thông báo thử đến thiết bị này.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể gửi thử.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section id="push" aria-labelledby="push-title" className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id="push-title" className="text-lg font-bold">Thông báo</h2>
        {status === 'enabled' && <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden="true" /> Đang bật</Badge>}
        {status === 'disabled' && vapidPublicKey && <Badge variant="secondary">Đang tắt</Badge>}
      </div>
      <p className="text-sm text-text-muted">Nhận bản tin lúc 08:00 giờ Việt Nam vào ngày có mục cần nhắc. Chuông trong HomeBase vẫn hiển thị lịch nhắc.</p>

      {status === 'checking' ? (
        <p role="status" className="flex items-center gap-2 text-sm text-text-muted"><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Đang kiểm tra thiết bị…</p>
      ) : status === 'ios-not-installed' ? (
        <div className="rounded-xl bg-secondary p-3.5 text-sm text-text-secondary">
          <p>Để nhận thông báo trên iPhone, hãy cài HomeBase lên Màn hình chính rồi mở từ biểu tượng ứng dụng.</p>
          <a href="#installation" className="mt-1 inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline">Xem cách cài trên iPhone</a>
        </div>
      ) : status === 'unsupported' ? (
        <p className="rounded-xl bg-secondary p-3.5 text-sm text-text-secondary">Trình duyệt này chưa hỗ trợ thông báo thiết bị.</p>
      ) : status === 'denied' ? (
        <p className="rounded-xl bg-warning-subtle p-3.5 text-sm text-text-secondary">Quyền thông báo đang bị chặn. Bạn có thể mở lại trong cài đặt thông báo của thiết bị hoặc trình duyệt rồi tải lại HomeBase.</p>
      ) : status === 'enabled' ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleSendTest} disabled={isBusy}><Send className="size-4" aria-hidden="true" /> Gửi thử tới thiết bị này</Button>
          <Button type="button" variant="ghost" size="sm" onClick={handleDisable} disabled={isBusy}><BellOff className="size-4" aria-hidden="true" /> Tắt trên thiết bị này</Button>
        </div>
      ) : !vapidPublicKey ? (
        <p className="rounded-xl bg-secondary p-3.5 text-sm text-text-secondary">Bản HomeBase này chưa cấu hình thông báo thiết bị.</p>
      ) : (
        <Button type="button" size="sm" onClick={handleEnable} disabled={isBusy}>
          {isBusy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Bell className="size-4" aria-hidden="true" />}
          {isBusy ? 'Đang bật…' : 'Bật thông báo trên thiết bị này'}
        </Button>
      )}
    </section>
  );
}
