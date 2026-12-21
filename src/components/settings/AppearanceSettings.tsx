'use client';

import { Check, Laptop, Moon, PanelLeft, PanelLeftClose, Sun } from 'lucide-react';
import { DEFAULT_MOBILE_TABS, MOBILE_TAB_OPTIONS } from '@/config/nav';
import { useDeviceLayout } from '@/hooks/useDeviceLayout';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/utils';
import { ThemePaletteSettings } from './ThemePaletteSettings';

const MODES = [
  { id: 'system', label: 'Hệ thống', icon: Laptop, preview: 'bg-[linear-gradient(115deg,#f4f6fa_50%,#1c2534_50%)]' },
  { id: 'light', label: 'Sáng', icon: Sun, preview: 'bg-[#f4f6fa]' },
  { id: 'dark', label: 'Tối', icon: Moon, preview: 'bg-[#1c2534]' },
] as const;

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const { compactSidebar, setCompactSidebar, mobileTabs, setMobileTabs } = useDeviceLayout();

  return (
    <>
      <section id="appearance" aria-labelledby="appearance-title" className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
        <div>
          <h2 id="appearance-title" className="text-lg font-bold">Giao diện</h2>
          <p className="mt-1 text-sm text-text-muted">Chế độ Hệ thống tự đổi sáng và tối theo thiết bị.</p>
        </div>
        <div role="group" aria-label="Chế độ màu" className="grid grid-cols-3 gap-2 sm:gap-3">
          {MODES.map(({ id, label, icon: Icon, preview }) => (
            <button key={id} type="button" aria-pressed={theme === id} onClick={() => setTheme(id)}
              className={cn('min-w-0 space-y-2 rounded-xl border p-2 text-sm hover:bg-accent', theme === id ? 'border-primary bg-accent text-accent-foreground' : 'border-border text-text-secondary')}>
              <span aria-hidden="true" className={cn('relative block h-9 overflow-hidden rounded-md border border-input sm:h-14', preview)}>
                <span className="absolute top-2 left-2 h-1 w-1/3 rounded-full bg-[#6884c1]" />
                <span className="absolute top-4.5 left-2 h-1 w-1/5 rounded-full bg-[#90a4cd]" />
              </span>
              <span className="flex flex-wrap items-center justify-center gap-1.5 py-0.5 font-semibold">
                <Icon className="size-4 shrink-0" aria-hidden="true" /> {label}
                {theme === id && <Check className="hidden size-3.5 shrink-0 sm:block" aria-hidden="true" />}
              </span>
            </button>
          ))}
        </div>
        <ThemePaletteSettings />
      </section>

      <section id="navigation" aria-labelledby="navigation-title" className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
        <div>
          <h2 id="navigation-title" className="text-lg font-bold">Điều hướng</h2>
          <p className="mt-1 text-sm text-text-muted">Bố cục được lưu trong trình duyệt này.</p>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Hai lối tắt cạnh Hôm nay trên iPhone</legend>
          <div className="grid gap-2 min-[380px]:grid-cols-2">
            {mobileTabs.map((value, index) => (
              <Select key={index} label={`Lối tắt ${index + 1}`} value={value} onChange={(event) => {
                const next: [string, string] = [...mobileTabs];
                const otherIndex = index === 0 ? 1 : 0;
                if (next[otherIndex] === event.target.value) next[otherIndex] = value;
                next[index] = event.target.value;
                setMobileTabs(next);
              }}>
                {MOBILE_TAB_OPTIONS.map(({ href, name }) => <option key={href} value={href}>{name}</option>)}
              </Select>
            ))}
          </div>
          {(mobileTabs[0] !== DEFAULT_MOBILE_TABS[0] || mobileTabs[1] !== DEFAULT_MOBILE_TABS[1]) && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setMobileTabs([...DEFAULT_MOBILE_TABS])}>Khôi phục Sách và Thu chi</Button>
          )}
        </fieldset>
        <fieldset className="space-y-2 border-t border-border pt-4">
          <legend className="text-sm font-semibold">Thanh bên trên MacBook</legend>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={compactSidebar ? 'outline' : 'secondary'} aria-pressed={!compactSidebar} onClick={() => setCompactSidebar(false)}><PanelLeft className="size-4" aria-hidden="true" /> Đầy đủ</Button>
            <Button type="button" size="sm" variant={compactSidebar ? 'secondary' : 'outline'} aria-pressed={compactSidebar} onClick={() => setCompactSidebar(true)}><PanelLeftClose className="size-4" aria-hidden="true" /> Thu gọn</Button>
          </div>
        </fieldset>
      </section>
    </>
  );
}
