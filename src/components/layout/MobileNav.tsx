'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Grid2X2, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { HOME_HREF, NAV_GROUPS, NAV_ITEMS, SETTINGS_ITEM, isNavActive } from '@/config/nav';
import { useDeviceLayout } from '@/hooks/useDeviceLayout';
import { Modal } from '@/components/ui/Modal';

const tabClass = (active: boolean) => cn(
  'flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[11px] font-medium leading-tight',
  active ? 'bg-accent font-semibold text-accent-foreground' : 'text-text-secondary hover:bg-accent hover:text-foreground',
);

export function MobileNav({ onOpenQuickAdd }: { onOpenQuickAdd: () => void }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { mobileTabs } = useDeviceLayout();
  const tabs = [HOME_HREF, ...mobileTabs].flatMap((href) => NAV_ITEMS.filter((item) => item.href === href));
  const moreActive = !tabs.some(({ href }) => isNavActive(pathname, href));

  return (
    <>
      <div className="app-mobile-bar fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-2">
          <nav aria-label="Điều hướng chính" className="grid min-w-0 flex-1 grid-cols-4 gap-1">
            {tabs.map((item) => {
              const active = isNavActive(pathname, item.href);
              return (
                <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} aria-label={item.name} className={tabClass(active)}>
                  <item.icon aria-hidden="true" className="size-5" />
                  <span className="max-w-full truncate">{item.shortName ?? item.name}</span>
                </Link>
              );
            })}
            <button type="button" aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)} className={tabClass(moreActive)}>
              <Grid2X2 aria-hidden="true" className="size-5" />
              <span>Tất cả</span>
            </button>
          </nav>
          <div className="shrink-0 border-l border-border pl-2">
            <button type="button" onClick={onOpenQuickAdd} aria-label="Thêm nhanh" aria-haspopup="dialog"
              className="grid size-11 place-items-center rounded-[14px] bg-primary text-primary-foreground hover:bg-primary-hover active:scale-95">
              <Plus className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <Modal isOpen={menuOpen} onClose={() => setMenuOpen(false)} title="Tất cả mục" maxWidth="sm">
        <nav aria-label="Tất cả mục" className="space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.name} role="group" aria-label={group.name}>
              <p className="mb-1 text-xs font-semibold text-text-muted" aria-hidden="true">{group.name}</p>
              {group.items.map(({ name, href, icon: Icon }) => {
                const active = isNavActive(pathname, href);
                return (
                  <Link key={href} href={href} onClick={() => setMenuOpen(false)} aria-current={active ? 'page' : undefined}
                    className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium hover:bg-accent', active && 'bg-accent font-semibold text-accent-foreground')}>
                    <Icon className="size-[18px] shrink-0" aria-hidden="true" /> {name}
                  </Link>
                );
              })}
            </div>
          ))}
          <Link href={SETTINGS_ITEM.href} onClick={() => setMenuOpen(false)} aria-current={isNavActive(pathname, SETTINGS_ITEM.href) ? 'page' : undefined}
            className="flex min-h-11 items-center gap-3 rounded-xl bg-secondary px-3 text-sm font-semibold hover:bg-accent">
            <SETTINGS_ITEM.icon aria-hidden="true" className="size-[18px]" /> Cài đặt
          </Link>
        </nav>
      </Modal>
    </>
  );
}
