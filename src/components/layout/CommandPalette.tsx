'use client';

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  CalendarHeart,
  CheckCircle2,
  CornerDownLeft,
  NotebookPen,
  Plus,
  ScanBarcode,
  Search,
  Tv,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { NAV_ITEMS, SETTINGS_ITEM } from '@/config/nav';
import { Modal } from '@/components/ui/Modal';
import { useLibrary } from '@/hooks/useLibrary';
import { useMaintenanceItems } from '@/hooks/useMaintenance';
import { useImportantDates } from '@/hooks/useImportantDates';
import { useMediaEntries } from '@/hooks/useEntertainment';
import { useQuickActions } from '@/hooks/useQuickActions';
import { useWorkspaceNotes } from '@/hooks/useWorkspace';
import { evaluateMaintenanceItem } from '@/lib/maintenance';
import { matches, parseIntent } from '@/lib/search';
import { cn } from '@/lib/utils';
import { NOTE_KINDS } from '@/lib/workspace';
import type { WorkspaceNoteSummary } from '@/types/workspace';

const EMPTY_NOTES: WorkspaceNoteSummary[] = [];

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
  run: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onAddBook: () => void;
  onLookupBook: () => void;
}

export function CommandPalette(props: CommandPaletteProps) {
  if (!props.isOpen) return null;
  return <PaletteContent {...props} />;
}

function PaletteContent({ onClose, onAddBook, onLookupBook }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const { data: books = [] } = useLibrary();
  const { data: tasks = [] } = useMaintenanceItems();
  const { data: dates = [] } = useImportantDates();
  const { data: media = [] } = useMediaEntries();
  const { quickComplete, addPages } = useQuickActions();
  const deferredQuery = useDeferredValue(query);
  const noteIntent = parseIntent(deferredQuery);
  const noteTerm = noteIntent.kind === 'text' ? noteIntent.term : '';
  const { data: notes = EMPTY_NOTES } = useWorkspaceNotes({ query: noteTerm, limit: 5 }, noteTerm.length >= 2);

  const items = useMemo<PaletteItem[]>(() => {
    const go = (href: string) => () => {
      onClose();
      router.push(href);
    };
    const intent = parseIntent(query);
    const result: PaletteItem[] = [];

    if (intent.kind === 'pages') {
      const reading = books
        .filter((b) => b.status === 'READING')
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      if (reading[0]) {
        const book = reading[0];
        result.push({
          id: 'cmd-pages',
          group: 'Lệnh',
          label: `Ghi +${intent.pages} trang`,
          hint: book.title,
          icon: BookOpen,
          run: () => {
            onClose();
            void addPages(book, intent.pages);
          },
        });
      } else {
        result.push({
          id: 'cmd-pages-none',
          group: 'Lệnh',
          label: 'Chưa có sách nào đang đọc',
          hint: 'Mở tủ sách',
          icon: BookOpen,
          run: go('/app/library'),
        });
      }
      return result;
    }

    if (intent.kind === 'isbn') {
      result.push({
        id: 'cmd-isbn',
        group: 'Lệnh',
        label: `Tra cứu ISBN ${intent.isbn}`,
        icon: ScanBarcode,
        run: () => {
          onClose();
          onLookupBook();
        },
      });
    }

    if (intent.kind === 'done') {
      const candidates = tasks
        .filter((t) => t.is_active && matches(t.title, intent.term))
        .map((t) => evaluateMaintenanceItem(t))
        .sort((a, b) => a.daysUntilDue - b.daysUntilDue)
        .slice(0, 6);
      for (const entry of candidates) {
        result.push({
          id: `done-${entry.item.id}`,
          group: 'Đánh dấu đã làm',
          label: entry.item.title,
          hint: entry.item.recurrence_mode === 'USAGE_BASED' ? 'Cần nhập số km' : undefined,
          icon: CheckCircle2,
          run: () => {
            onClose();
            if (entry.item.recurrence_mode === 'USAGE_BASED') {
              toast.info('Mục này theo số km, hãy ghi nhận trong trang Việc định kỳ.');
              router.push('/app/maintenance');
              return;
            }
            void quickComplete(entry.item);
          },
        });
      }
      if (result.length === 0) {
        result.push({
          id: 'done-none',
          group: 'Đánh dấu đã làm',
          label: 'Không tìm thấy việc phù hợp',
          icon: CheckCircle2,
          run: go('/app/maintenance'),
        });
      }
      return result;
    }

    const term = intent.kind === 'text' ? intent.term : '';

    // Actions
    const actions: PaletteItem[] = [
      {
        id: 'act-add-note',
        group: 'Thêm nhanh',
        label: 'Thêm ghi chú',
        icon: NotebookPen,
        run: go('/app/workspace?add=workspace-note'),
      },
      {
        id: 'act-add-book',
        group: 'Thêm nhanh',
        label: 'Thêm sách mới',
        icon: Plus,
        run: () => {
          onClose();
          onAddBook();
        },
      },
      {
        id: 'act-lookup',
        group: 'Thêm nhanh',
        label: 'Tra cứu sách (tên, tác giả, ISBN)',
        hint: 'Kiểm tra đã sở hữu chưa',
        icon: Search,
        run: () => {
          onClose();
          onLookupBook();
        },
      },
    ];
    result.push(...actions.filter((a) => matches(a.label, term)));

    // Pages
    for (const nav of [...NAV_ITEMS, SETTINGS_ITEM]) {
      if (matches(nav.name, term)) {
        result.push({
          id: `nav-${nav.href}`,
          group: 'Đi tới',
          label: nav.name,
          icon: nav.icon,
          run: go(nav.href),
        });
      }
    }

    if (term) {
      if (term === noteTerm) {
        for (const note of notes) {
          result.push({
            id: `note-${note.id}`, group: 'Ghi chú', label: note.title, hint: NOTE_KINDS[note.kind],
            icon: NotebookPen, run: go(`/app/workspace?note=${note.id}`),
          });
        }
      }
      books
        .filter((b) => matches(b.title, term) || matches(b.author, term))
        .slice(0, 5)
        .forEach((b) =>
          result.push({
            id: `book-${b.id}`,
            group: 'Sách',
            label: b.title,
            hint: b.author ?? undefined,
            icon: BookOpen,
            run: go(`/app/library/${b.id}`),
          })
        );
      tasks
        .filter((t) => matches(t.title, term))
        .slice(0, 5)
        .forEach((t) =>
          result.push({
            id: `task-${t.id}`,
            group: 'Việc định kỳ',
            label: t.title,
            icon: Wrench,
            run: go('/app/maintenance'),
          })
        );
      dates
        .filter((d) => matches(d.title, term) || matches(d.person_name, term))
        .slice(0, 5)
        .forEach((d) =>
          result.push({
            id: `date-${d.id}`,
            group: 'Ngày quan trọng',
            label: d.title,
            hint: d.person_name ?? undefined,
            icon: CalendarHeart,
            run: go('/app/dates'),
          })
        );
      media
        .filter((m) => matches(m.title, term))
        .slice(0, 5)
        .forEach((m) =>
          result.push({
            id: `media-${m.id}`,
            group: 'Giải trí',
            label: m.title,
            hint: m.platform ?? undefined,
            icon: Tv,
            run: go('/app/entertainment'),
          })
        );
    }

    return result;
  }, [query, books, tasks, dates, media, notes, noteTerm, onClose, onAddBook, onLookupBook, router, quickComplete, addPages]);

  const safeActive = Math.min(active, Math.max(items.length - 1, 0));

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${safeActive}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [safeActive]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(0, items.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      items[safeActive]?.run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  let lastGroup = '';

  return (
    <Modal isOpen onClose={onClose} title="Tìm kiếm và lệnh nhanh" placement="top" initialFocus={inputRef} maxWidth="xl">
      <div onKeyDown={onKeyDown}>
        <div className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 focus-within:border-ring">
          <Search className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            role="combobox"
            aria-label="Tìm hoặc nhập lệnh"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[safeActive] ? `palette-${items[safeActive].id}` : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="Tìm tên, ISBN hoặc gõ +20 trang"
            className="h-12 min-w-0 w-full bg-transparent text-base md:text-sm text-foreground placeholder:text-text-muted focus:outline-none"
          />
        </div>

        <ul id="palette-list" role="listbox" ref={listRef} className="max-h-[50dvh] overflow-y-auto py-1.5">
          {items.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-text-muted">Không có kết quả.</li>
          )}
          {items.map((item, index) => {
            const showGroup = item.group !== lastGroup;
            lastGroup = item.group;
            return (
              <React.Fragment key={item.id}>
                {showGroup && (
                  <li role="presentation" className="px-2.5 pt-2 pb-1 text-xs font-semibold text-text-muted">
                    {item.group}
                  </li>
                )}
                <li
                  id={`palette-${item.id}`}
                  role="option"
                  aria-selected={index === safeActive}
                  data-index={index}
                  onMouseMove={() => setActive(index)}
                  onClick={() => item.run()}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm',
                    index === safeActive ? 'bg-accent text-foreground' : 'text-text-secondary'
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.hint && <span className="max-w-[35%] truncate text-xs text-text-muted">{item.hint}</span>}
                  {index === safeActive && (
                    <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                  )}
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      </div>
    </Modal>
  );
}
