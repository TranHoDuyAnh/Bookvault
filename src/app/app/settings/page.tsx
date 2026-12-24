'use client';

import { Suspense, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CalendarDays, Check, Laptop, LayoutList, Loader2, LogOut, Monitor, Navigation, Smartphone, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { updateProfile, signOut } from '@/services/auth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AppearanceSettings } from '@/components/settings/AppearanceSettings';
import { PushNotificationCard } from '@/components/settings/PushNotificationCard';
import { TodayLayoutSettings } from '@/components/settings/TodayLayoutSettings';
import { GoogleCalendarSettings } from '@/components/calendar/GoogleCalendarSettings';
import { toast } from 'sonner';

const SECTIONS = [
  { id: 'today-layout', label: 'Hôm nay', icon: LayoutList },
  { id: 'appearance', label: 'Giao diện', icon: Monitor },
  { id: 'navigation', label: 'Điều hướng', icon: Navigation },
  { id: 'push', label: 'Thông báo', icon: Bell },
  { id: 'google-calendar', label: 'Google Calendar', icon: CalendarDays },
  { id: 'installation', label: 'Cài ứng dụng', icon: Smartphone },
  { id: 'account', label: 'Tài khoản', icon: User },
];

export default function SettingsPage() {
  const router = useRouter();
  const { user, profile, loading, setProfile } = useAuth();
  const [draftName, setDraftName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const displayName = draftName ?? profile?.display_name ?? '';
  const canSave = !!user && !!displayName.trim() && displayName.trim() !== (profile?.display_name ?? '');

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !canSave || saving) return;
    setSaving(true);
    try {
      const saved = await updateProfile(user.id, { display_name: displayName.trim() });
      setProfile(saved);
      setDraftName(null);
      toast.success('Đã lưu tên hiển thị.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được tên hiển thị.');
    } finally {
      setSaving(false);
    }
  }

  async function logOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/login');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không thể đăng xuất.');
      setSigningOut(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="app-page-title">Cài đặt</h1>
      <div className="grid items-start gap-4 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Mục cài đặt" className="flex flex-wrap gap-1.5 lg:sticky lg:top-22 lg:grid lg:rounded-3xl lg:border lg:border-border lg:bg-card lg:p-2">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-card px-3 text-sm font-medium text-text-secondary hover:bg-accent hover:text-accent-foreground lg:bg-transparent">
              <Icon className="size-4 shrink-0" aria-hidden="true" /> {label}
            </a>
          ))}
        </nav>

        <div className="min-w-0 max-w-3xl space-y-4">
          <TodayLayoutSettings userId={user?.id} />
          <AppearanceSettings />
          <PushNotificationCard />
          <Suspense>
            <GoogleCalendarSettings userId={user?.id} />
          </Suspense>
          <section id="installation" aria-labelledby="installation-title" className="space-y-3 rounded-3xl border border-border bg-card p-4 sm:p-6">
            <h2 id="installation-title" className="text-lg font-bold">Cài ứng dụng</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5 rounded-xl bg-secondary p-3.5">
                <h3 className="flex items-center gap-2 text-sm font-semibold"><Smartphone className="size-4 shrink-0" aria-hidden="true" /> iPhone</h3>
                <p className="text-sm text-text-secondary">Trong Safari, chọn <strong>Chia sẻ → Thêm vào MH chính</strong>, bật <strong>Mở dưới dạng ứng dụng web</strong> rồi chọn <strong>Thêm</strong>.</p>
              </div>
              <div className="space-y-1.5 rounded-xl bg-secondary p-3.5">
                <h3 className="flex items-center gap-2 text-sm font-semibold"><Laptop className="size-4 shrink-0" aria-hidden="true" /> MacBook</h3>
                <p className="text-sm text-text-secondary">Trong Safari, chọn <strong>Tệp → Thêm vào Dock</strong> (File → Add to Dock) để mở HomeBase từ Dock.</p>
              </div>
            </div>
          </section>
          <section id="account" aria-labelledby="account-title" className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
            <h2 id="account-title" className="text-lg font-bold">Tài khoản</h2>
            {loading ? <p role="status" className="text-sm text-text-muted">Đang tải hồ sơ…</p> : (
              <>
                <form className="space-y-3" onSubmit={saveProfile}>
                  <p className="wrap-break-word text-sm text-text-secondary">Email <span className="font-semibold text-foreground">{user?.email}</span></p>
                  <Input label="Tên hiển thị" value={displayName} onChange={(event) => setDraftName(event.target.value)} autoComplete="nickname" required disabled={saving || !user} />
                  <Button type="submit" disabled={!canSave || saving} size="sm">
                    {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
                    {saving ? 'Đang lưu…' : 'Lưu tên hiển thị'}
                  </Button>
                </form>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                  <p className="text-sm text-text-muted">Kết thúc phiên trên thiết bị này.</p>
                  <Button type="button" variant="outline" size="sm" className="text-destructive" onClick={logOut} disabled={signingOut}>
                    <LogOut className="size-4" aria-hidden="true" /> {signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
                  </Button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
