'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { HOME_HREF, NAV_GROUPS, SETTINGS_ITEM, isNavActive } from '@/config/nav';
import { useDeviceLayout } from '@/hooks/useDeviceLayout';

export function Sidebar() {
  const pathname = usePathname();
  const { compactSidebar, setCompactSidebar } = useDeviceLayout();
  const ToggleIcon = compactSidebar ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = compactSidebar ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên';

  const renderLink = ({ name, href, icon: Icon }: typeof SETTINGS_ITEM) => {
    const active = isNavActive(pathname, href);
    return (
      <Link key={href} href={href} title={compactSidebar ? name : undefined} aria-label={name}
        aria-current={active ? 'page' : undefined}
        className={cn('flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
          compactSidebar && 'justify-center px-0',
          active ? 'bg-accent font-semibold text-accent-foreground' : 'text-text-secondary hover:bg-card hover:text-foreground')}>
        <Icon className="size-[18px] shrink-0" aria-hidden="true" />
        {!compactSidebar && <span className="truncate">{name}</span>}
      </Link>
    );
  };

  return (
    <aside className={cn('sticky top-0 hidden h-dvh shrink-0 flex-col self-start overflow-y-auto overscroll-contain border-r border-border bg-sidebar lg:flex',
      compactSidebar ? 'w-[4.5rem] px-2.5' : 'w-[13rem] px-3 xl:w-[14rem] xl:px-4')}>
      <div className={cn('flex min-h-[4.25rem] items-center gap-2 px-1', compactSidebar ? 'flex-col py-3' : 'justify-between')}>
        <Link href={HOME_HREF} aria-label="HomeBase · Hôm nay" className="flex min-w-0 items-center gap-2.5 rounded-xl">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><Home className="size-[18px]" aria-hidden="true" /></span>
          {!compactSidebar && <span className="truncate text-base font-bold tracking-tight">HomeBase</span>}
        </Link>
        <button type="button" aria-label={toggleLabel} title={toggleLabel} onClick={() => setCompactSidebar(!compactSidebar)}
          className="grid size-9 shrink-0 place-items-center rounded-xl text-text-muted hover:bg-accent hover:text-foreground"><ToggleIcon className="size-4" aria-hidden="true" /></button>
      </div>
      <nav aria-label="Điều hướng chính" className="space-y-4 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.name} role="group" aria-label={group.name} className="space-y-0.5">
            {!compactSidebar && <p className="mb-1 px-3 text-xs font-semibold text-text-muted" aria-hidden="true">{group.name}</p>}
            {group.items.map(renderLink)}
          </div>
        ))}
        <div className="border-t border-border pt-3">{renderLink(SETTINGS_ITEM)}</div>
      </nav>
    </aside>
  );
}
