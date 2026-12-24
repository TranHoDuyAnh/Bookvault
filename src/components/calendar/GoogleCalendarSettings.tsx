'use client';

import { CalendarDays } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { useDisconnectGoogleCalendar, useGoogleCalendar } from '@/hooks/useGoogleCalendar';

const results: Record<string, string> = {
  connected: 'Đã kết nối Google Calendar.',
  denied: 'Bạn đã hủy cấp quyền Google Calendar.',
  expired: 'Phiên kết nối đã hết hạn. Nếu bạn mở HomeBase từ màn hình chính iPhone, hãy thử kết nối trong Safari bằng cùng tài khoản HomeBase.',
  permission: 'Google chưa cấp quyền đọc lịch hoặc quyền truy cập dài hạn. Hãy kết nối lại và cho phép đọc sự kiện.',
  reconnect: 'Quyền đọc lịch đã hết hiệu lực. Hãy kết nối lại.',
  error: 'Chưa kết nối được Google Calendar. Bạn thử lại nhé.',
};

export function GoogleCalendarSettings({ userId }: { userId?: string }) {
  const params = useSearchParams();
  const outcome = params.get('google-calendar') ?? '';
  const status = useGoogleCalendar(userId);
  const disconnect = useDisconnectGoogleCalendar(userId);
  const connection = status.data?.connection;
  const result = Object.hasOwn(results, outcome) && (outcome !== 'connected' || connection === 'connected')
    ? results[outcome] : null;

  return (
    <section id="google-calendar" aria-labelledby="google-calendar-title" className="scroll-mt-24 space-y-3 rounded-3xl border border-border bg-card p-4 sm:p-6">
      <h2 id="google-calendar-title" className="flex items-center gap-2 text-lg font-bold">
        <CalendarDays aria-hidden="true" className="size-5 text-primary" /> Google Calendar
      </h2>
      <p className="text-sm text-text-secondary">Xem sự kiện từ lịch Google chính trong mục Hôm nay. HomeBase chỉ xin quyền đọc lịch.</p>
      {result && <p role="status" className="rounded-xl bg-secondary px-3 py-2 text-sm">{result}</p>}
      {status.isLoading && <p role="status" className="text-sm text-text-muted">Đang kiểm tra kết nối…</p>}
      {status.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-text-muted">{status.error.message}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void status.refetch()}>Thử lại</Button>
        </div>
      )}
      {connection === 'unavailable' && <p className="text-sm text-text-muted">Máy chủ chưa được cấu hình Google Calendar.</p>}
      {(connection === 'connected' || connection === 'disconnected') && (
        <div className="flex flex-wrap gap-2">
          <form method="post" action="/api/google-calendar/connect">
            <Button type="submit" size="sm" variant={connection === 'connected' ? 'outline' : 'default'} disabled={disconnect.isPending}>
              {connection === 'connected' ? 'Kết nối lại' : 'Kết nối Google Calendar'}
            </Button>
          </form>
          {connection === 'connected' && (
            <Button type="button" size="sm" variant="ghost" disabled={disconnect.isPending} onClick={() => {
              disconnect.mutate(undefined, {
                onSuccess: () => toast.success('Đã ngắt kết nối trên HomeBase.'),
                onError: (error) => toast.error(error.message),
              });
            }}>
              {disconnect.isPending ? 'Đang ngắt kết nối…' : 'Ngắt kết nối'}
            </Button>
          )}
        </div>
      )}
      {connection === 'connected' && (
        <p className="text-sm text-text-muted">
          {outcome !== 'reconnect' && 'Đã kết nối. '}Bạn có thể thu hồi quyền đọc lịch trong{' '}
          <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">Tài khoản Google</a>.
        </p>
      )}
    </section>
  );
}
