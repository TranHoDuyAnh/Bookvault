import {
  Activity,
  BookOpen,
  CalendarHeart,
  Dumbbell,
  Home,
  Tv,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  name: string;
  /** Shorter label for the mobile tab bar. */
  shortName?: string;
  href: string;
  icon: LucideIcon;
  /** Shown in the mobile bottom bar (the rest go under "Thêm"). */
  primaryMobile?: boolean;
}

export const HOME_HREF = '/app/today';

/** Single source of truth for Sidebar, MobileNav and the command palette. */
export const NAV_ITEMS: NavItem[] = [
  { name: 'Hôm nay', href: '/app/today', icon: Home, primaryMobile: true },
  { name: 'Sách', href: '/app/library', icon: BookOpen, primaryMobile: true },
  { name: 'Việc định kỳ', shortName: 'Việc', href: '/app/maintenance', icon: Wrench, primaryMobile: true },
  { name: 'Thể hình', href: '/app/fitness', icon: Dumbbell },
  { name: 'Nhịp sống', href: '/app/rhythm', icon: Activity },
  { name: 'Giải trí', href: '/app/entertainment', icon: Tv },
  { name: 'Ngày quan trọng', href: '/app/dates', icon: CalendarHeart },
];

export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
