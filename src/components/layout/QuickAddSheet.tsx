'use client';

import React, { useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, Flame, Plus, Search, type LucideIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { TodayTasks } from '@/components/today/TodayTasks';
import { TodayReading } from '@/components/today/TodayReading';
import { TodayHabits } from '@/components/today/TodayHabits';

type View = 'home' | 'tasks' | 'reading' | 'habits';

interface QuickAddSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAddBook: () => void;
  onOpenSearch: () => void;
}

function Tile({
  icon: Icon,
  label,
  hint,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-24 flex-col items-start justify-between rounded-xl border border-border bg-card p-3.5 text-left active:bg-accent transition-colors"
    >
      <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
      <span>
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        <span className="block text-xs text-text-muted">{hint}</span>
      </span>
    </button>
  );
}

const TITLES: Record<View, string> = {
  home: 'Thêm nhanh',
  tasks: 'Đánh dấu đã làm',
  reading: 'Ghi trang đã đọc',
  habits: 'Check-in thói quen',
};

export function QuickAddSheet({ isOpen, onClose, onAddBook, onOpenSearch }: QuickAddSheetProps) {
  const [view, setView] = useState<View>('home');

  // Always reopen on the home grid.
  const close = () => {
    setView('home');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title={TITLES[view]} maxWidth="md">
      {view === 'home' ? (
        <div className="grid grid-cols-2 gap-3">
          <Tile icon={CheckCircle2} label="Xong việc" hint="Việc đến hạn" onClick={() => setView('tasks')} />
          <Tile icon={BookOpen} label="Ghi trang" hint="Sách đang đọc" onClick={() => setView('reading')} />
          <Tile icon={Flame} label="Thói quen" hint="Check-in hôm nay" onClick={() => setView('habits')} />
          <Tile
            icon={Plus}
            label="Thêm sách"
            hint="Nhập tay hoặc tra cứu"
            onClick={() => {
              close();
              onAddBook();
            }}
          />
          <div className="col-span-2">
            <Tile
              icon={Search}
              label="Tìm kiếm"
              hint="Sách, việc, ngày quan trọng, giải trí"
              onClick={() => {
                close();
                onOpenSearch();
              }}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setView('home')}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-text-secondary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Quay lại
          </button>
          {view === 'tasks' && <TodayTasks bare />}
          {view === 'reading' && <TodayReading bare />}
          {view === 'habits' && <TodayHabits bare />}
        </div>
      )}
    </Modal>
  );
}
