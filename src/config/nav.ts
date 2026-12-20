import { Activity, BookOpen, CalendarHeart, Dumbbell, Home, NotebookPen, Settings, ShoppingBag, Tv, Wallet, Wrench } from 'lucide-react';

export const HOME_HREF = '/app/today';
export const SETTINGS_ITEM = { name: 'Cài đặt', href: '/app/settings', icon: Settings };

export const NAV_GROUPS = [
  { name: 'Mỗi ngày', items: [
    { name: 'Hôm nay', href: HOME_HREF, icon: Home },
    { name: 'Việc', href: '/app/maintenance', icon: Wrench },
    { name: 'Ngày quan trọng', shortName: 'Ngày nhớ', href: '/app/dates', icon: CalendarHeart },
  ] },
  { name: 'Cá nhân', items: [
    { name: 'Nhịp sống', href: '/app/rhythm', icon: Activity },
    { name: 'Thể hình', href: '/app/fitness', icon: Dumbbell },
    { name: 'Tiền cá nhân', shortName: 'Thu chi', href: '/app/money', icon: Wallet },
    { name: 'Muốn mua', href: '/app/wishlist', icon: ShoppingBag },
    { name: 'Không gian cá nhân', shortName: 'Ghi chú', href: '/app/workspace', icon: NotebookPen },
  ] },
  { name: 'Thư viện', items: [
    { name: 'Sách', href: '/app/library', icon: BookOpen },
    { name: 'Giải trí', href: '/app/entertainment', icon: Tv },
  ] },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap(({ items }) => items);
export const MOBILE_TAB_OPTIONS = NAV_ITEMS.filter(({ href }) => href !== HOME_HREF);
export const DEFAULT_MOBILE_TABS = ['/app/library', '/app/maintenance'] as const;

export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
