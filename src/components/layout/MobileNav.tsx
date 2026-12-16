'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Plus, Settings, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV_ITEMS, isNavActive } from '@/config/nav';

export function MobileNav({ onOpenQuickAdd }: { onOpenQuickAdd: () => void }) {
  const pathname = usePathname();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const primary = NAV_ITEMS.filter((i) => i.primaryMobile);
  const more = [
    ...NAV_ITEMS.filter((i) => !i.primaryMobile),
    { name: 'Cài đặt', href: '/app/settings', icon: Settings },
  ];
  const moreActive = more.some((i) => isNavActive(pathname, i.href));

  const tabClass = (active: boolean) =>
    cn(
      'flex min-h-11 min-w-14 flex-col items-center justify-center gap-0.5 rounded-md px-2 text-xs transition-colors',
      active ? 'text-primary font-semibold' : 'text-text-muted hover:text-foreground font-medium'
    );

  const [first, ...rest] = primary;

  return (
    <>
      <nav
        aria-label="Điều hướng chính"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden border-t border-border bg-sidebar px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-around">
          <Link
            href={first.href}
            aria-current={isNavActive(pathname, first.href) ? 'page' : undefined}
            className={tabClass(isNavActive(pathname, first.href))}
          >
            <first.icon className="h-5 w-5" />
            <span>{first.name}</span>
          </Link>

          {rest.slice(0, 1).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isNavActive(pathname, item.href) ? 'page' : undefined}
              className={tabClass(isNavActive(pathname, item.href))}
            >
              <item.icon className="h-5 w-5" />
              <span>{item.name}</span>
            </Link>
          ))}

          <button
            type="button"
            onClick={onOpenQuickAdd}
            aria-label="Thêm nhanh hoặc tìm kiếm"
            className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md active:scale-95 transition-transform"
          >
            <Plus className="h-6 w-6" />
          </button>

          {rest.slice(1).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isNavActive(pathname, item.href) ? 'page' : undefined}
              className={tabClass(isNavActive(pathname, item.href))}
            >
              <item.icon className="h-5 w-5" />
              <span>{item.shortName ?? item.name}</span>
            </Link>
          ))}

          <button
            type="button"
            onClick={() => setIsMoreOpen(true)}
            aria-haspopup="dialog"
            className={tabClass(moreActive)}
          >
            <Menu className="h-5 w-5" />
            <span>Thêm</span>
          </button>
        </div>
      </nav>

      {isMoreOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/50 flex items-end" onClick={() => setIsMoreOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu HomeBase"
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-card text-card-foreground rounded-t-xl p-5 space-y-4 max-h-[80vh] overflow-y-auto border-t border-border shadow-lg pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-semibold text-base text-foreground">Menu HomeBase</h3>
              <button
                type="button"
                onClick={() => setIsMoreOpen(false)}
                className="p-2 rounded-md text-text-muted hover:bg-accent hover:text-foreground"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {more.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMoreOpen(false)}
                  className="flex items-center gap-3 p-3 min-h-11 rounded-lg border border-border bg-secondary/40 hover:bg-accent transition-colors text-sm font-medium text-foreground"
                >
                  <item.icon className="h-4 w-4 text-text-secondary shrink-0" />
                  <span className="truncate">{item.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
