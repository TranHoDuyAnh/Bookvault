'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LogOut, PanelLeftClose, PanelLeftOpen, Search, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUser } from '@/hooks/useUser';
import { signOut } from '@/services/auth';
import { HOME_HREF, NAV_ITEMS, isNavActive } from '@/config/nav';

interface SidebarProps {
  onOpenPalette: () => void;
}

const linkClass = (active: boolean, collapsed: boolean) =>
  cn(
    'flex items-center gap-2.5 rounded-md min-h-9 px-2.5 py-1.5 text-[13px] transition-colors duration-150',
    collapsed && 'justify-center px-0',
    active
      ? 'bg-secondary text-foreground font-medium'
      : 'text-text-secondary hover:bg-accent hover:text-foreground'
  );

export function Sidebar({ onOpenPalette }: SidebarProps) {
  const pathname = usePathname();
  const { user, profile } = useUser();
  const [collapsed, setCollapsed] = useState(false);

  const settingsActive = isNavActive(pathname, '/app/settings');

  return (
    <aside
      className={cn(
        'hidden lg:flex flex-col justify-between border-r border-border bg-sidebar text-sidebar-foreground min-h-screen shrink-0 transition-[width] duration-150',
        collapsed ? 'w-16 p-2' : 'w-56 p-3'
      )}
    >
      <div className="space-y-4">
        <div className={cn('flex items-center pt-1', collapsed ? 'justify-center' : 'justify-between px-1.5')}>
          <Link href={HOME_HREF} className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Home className="h-4 w-4" />
            </div>
            {!collapsed && (
              <span className="text-sm font-semibold tracking-tight text-foreground truncate">
                HomeBase
              </span>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-md p-1.5 text-text-muted hover:bg-accent hover:text-foreground transition-colors"
              title="Thu gọn thanh bên"
              aria-label="Thu gọn thanh bên"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="rounded-md p-1.5 text-text-muted hover:bg-accent hover:text-foreground transition-colors"
              title="Mở rộng thanh bên"
              aria-label="Mở rộng thanh bên"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenPalette}
          title="Tìm hoặc ra lệnh (⌘K)"
          className={cn(
            'flex w-full items-center gap-2.5 rounded-md border border-border bg-card min-h-9 px-2.5 text-[13px] text-text-muted hover:text-foreground transition-colors',
            collapsed && 'justify-center px-0'
          )}
        >
          <Search className="h-4 w-4 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Tìm hoặc ra lệnh</span>
              <kbd className="rounded border border-border bg-secondary px-1.5 font-mono text-xs">⌘K</kbd>
            </>
          )}
        </button>

        <nav className="space-y-0.5" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.name : undefined}
                aria-current={active ? 'page' : undefined}
                className={linkClass(active, collapsed)}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.name}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1.5 pt-3 border-t border-border">
        <Link
          href="/app/settings"
          title={collapsed ? 'Cài đặt' : undefined}
          aria-current={settingsActive ? 'page' : undefined}
          className={linkClass(settingsActive, collapsed)}
        >
          <Settings className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="truncate">Cài đặt</span>}
        </Link>

        <div
          className={cn(
            'flex items-center rounded-md bg-card p-2 border border-border',
            collapsed ? 'justify-center' : 'justify-between gap-2'
          )}
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-foreground font-semibold text-xs shrink-0 border border-border">
              {profile?.display_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || 'U'}
            </div>
            {!collapsed && (
              <p className="text-xs font-medium text-foreground truncate">
                {profile?.display_name || user?.email?.split('@')[0] || 'Tôi'}
              </p>
            )}
          </div>

          {!collapsed && (
            <button
              type="button"
              onClick={() => signOut()}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="rounded-md p-1 text-text-muted hover:bg-destructive-subtle hover:text-destructive transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
