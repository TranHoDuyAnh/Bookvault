'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, CalendarHeart, CheckCircle2, Dumbbell, Flame, NotebookPen, Plus, ShoppingBag, Tv, Wallet, Wrench } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { TodayTasks } from '@/components/today/TodayTasks';
import { TodayReading } from '@/components/today/TodayReading';
import { TodayHabits } from '@/components/today/TodayHabits';

const RECORD_ACTIONS = [
  { id: 'tasks', label: 'Xong việc', icon: CheckCircle2 },
  { id: 'reading', label: 'Ghi số trang', icon: BookOpen },
  { id: 'habits', label: 'Check-in', icon: Flame },
] as const;

const CREATE_ACTIONS = [
  { label: 'Thêm ghi chú', href: '/app/workspace?add=workspace-note', icon: NotebookPen },
  { label: 'Ghi thu chi', href: '/app/money?add=money', icon: Wallet },
  { label: 'Thêm món muốn mua', href: '/app/wishlist?add=wishlist', icon: ShoppingBag },
  { label: 'Ghi cân nặng', href: '/app/fitness?add=weight', icon: Dumbbell },
  { label: 'Thêm ngày', href: '/app/dates?add=date', icon: CalendarHeart },
  { label: 'Thêm việc', href: '/app/maintenance?add=task', icon: Wrench },
  { label: 'Thêm thói quen', href: '/app/rhythm?add=habit', icon: Flame },
  { label: 'Thêm giải trí', href: '/app/entertainment?add=media', icon: Tv },
];

type View = 'home' | typeof RECORD_ACTIONS[number]['id'];

const TITLES: Record<View, string> = {
  home: 'Thêm nhanh',
  tasks: 'Đánh dấu đã làm',
  reading: 'Ghi số trang',
  habits: 'Check-in thói quen',
};

const ACTION = 'flex min-h-12 min-w-0 items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-left text-sm font-semibold hover:bg-accent';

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
            <p id="quick-record-label" className="mb-2 text-xs font-semibold text-text-muted">Ghi nhận hôm nay</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {RECORD_ACTIONS.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" className={ACTION} onClick={() => setView(id)}><Icon className="size-[18px] shrink-0 text-primary" aria-hidden="true" /> {label}</button>
              ))}
            </div>
          </div>
          <div role="group" aria-labelledby="quick-create-label">
            <p id="quick-create-label" className="mb-2 text-xs font-semibold text-text-muted">Thêm vào HomeBase</p>
            <div className="grid grid-cols-2 gap-2">
              {CREATE_ACTIONS.map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} className={ACTION} onClick={close}><Icon className="size-[18px] shrink-0 text-primary" aria-hidden="true" /> {label}</Link>
              ))}
              <button type="button" className={ACTION} onClick={() => { close(); onAddBook(); }}>
                <Plus className="size-[18px] shrink-0 text-primary" aria-hidden="true" /> Thêm sách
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
