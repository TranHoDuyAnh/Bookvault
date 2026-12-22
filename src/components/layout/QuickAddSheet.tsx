'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, BookPlus, CalendarHeart, CheckCircle2, Dumbbell, Flame, ShoppingBag, Tv, Wallet, Wrench } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import { TodayTasks } from '@/components/today/TodayTasks';
import { TodayReading } from '@/components/today/TodayReading';
import { TodayHabits } from '@/components/today/TodayHabits';

// The everyday actions come first and get the large buttons.
const RECORD_ACTIONS = [
  { id: 'tasks', label: 'Xong việc', icon: CheckCircle2 },
  { id: 'habits', label: 'Check-in', icon: Flame },
  { id: 'reading', label: 'Ghi số trang', icon: BookOpen },
] as const;

const CREATE_ACTIONS = [
  { label: 'Việc', href: '/app/maintenance?add=task', icon: Wrench },
  { label: 'Ngày', href: '/app/dates?add=date', icon: CalendarHeart },
  { label: 'Muốn mua', href: '/app/wishlist?add=wishlist', icon: ShoppingBag },
  { label: 'Cân nặng', href: '/app/fitness?add=weight', icon: Dumbbell },
  { label: 'Thói quen', href: '/app/rhythm?add=habit', icon: Flame },
  { label: 'Giải trí', href: '/app/entertainment?add=media', icon: Tv },
];

type View = 'home' | typeof RECORD_ACTIONS[number]['id'];

const TITLES: Record<View, string> = {
  home: 'Thêm nhanh',
  tasks: 'Đánh dấu đã làm',
  reading: 'Ghi số trang',
  habits: 'Check-in thói quen',
};

const ACTION = 'flex min-h-14 min-w-0 items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-left text-sm font-semibold hover:bg-accent';
const TILE = 'flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-xs font-medium text-text-secondary hover:bg-accent hover:text-foreground';

export function QuickAddSheet({ isOpen, onClose, onAddBook }: {
  isOpen: boolean;
  onClose: () => void;
  onAddBook: () => void;
}) {
  const [view, setView] = useState<View>('home');
  const close = () => { setView('home'); onClose(); };

  return (
    <Modal isOpen={isOpen} onClose={close} title={TITLES[view]} maxWidth="lg">
      {view === 'home' ? (
        <div className="space-y-5">
          <div role="group" aria-labelledby="quick-record-label">
            <p id="quick-record-label" className="mb-2 text-xs font-semibold text-text-muted">Hay dùng</p>
            <div className="grid grid-cols-2 gap-2">
              <Link href="/app/money?add=money" className={cn(ACTION, 'border-primary bg-primary text-primary-foreground hover:bg-primary-hover')} onClick={close}>
                <Wallet className="size-[18px] shrink-0" aria-hidden="true" /> Ghi thu chi
              </Link>
              {RECORD_ACTIONS.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" className={ACTION} onClick={() => setView(id)}><Icon className="size-[18px] shrink-0 text-primary" aria-hidden="true" /> {label}</button>
              ))}
            </div>
          </div>
          <div role="group" aria-labelledby="quick-create-label">
            <p id="quick-create-label" className="mb-1 text-xs font-semibold text-text-muted">Thêm mới</p>
            <div className="grid grid-cols-4 gap-1">
              {CREATE_ACTIONS.map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} className={TILE} onClick={close}><Icon className="size-5 shrink-0" aria-hidden="true" /> {label}</Link>
              ))}
              <button type="button" className={TILE} onClick={() => { close(); onAddBook(); }}>
                <BookPlus className="size-5 shrink-0" aria-hidden="true" /> Sách
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <button type="button" onClick={() => setView('home')} className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-medium text-text-secondary">
            <ArrowLeft className="size-4" aria-hidden="true" /> Quay lại
          </button>
          {view === 'tasks' && <TodayTasks bare />}
          {view === 'reading' && <TodayReading bare />}
          {view === 'habits' && <TodayHabits bare />}
        </div>
      )}
    </Modal>
  );
}
