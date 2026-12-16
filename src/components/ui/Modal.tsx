'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  className,
  maxWidth = 'lg',
}: ModalProps) {
  const titleId = React.useId();
  const [viewportHeight, setViewportHeight] = React.useState<number | null>(null);

  // iOS keeps the layout viewport fixed when the keyboard opens; track the visible
  // height so the sheet stays above the keyboard.
  React.useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const update = () => setViewportHeight(vv.height);
    update();
    vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, [isOpen]);
  const dialogRef = React.useRef<HTMLDivElement>(null);

  // Move focus into the dialog on open and give it back on close.
  React.useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => previous?.focus?.();
  }, [isOpen]);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-x-0 top-0 z-50 flex items-end justify-center sm:items-center sm:p-6 sm:overflow-y-auto"
      style={{ height: viewportHeight ?? '100dvh' }}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Box */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          'relative z-50 w-full focus:outline-none animate-sheet-up sm:animate-none rounded-t-2xl sm:rounded-xl bg-popover text-popover-foreground border border-border px-5 pt-3 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 shadow-xl sm:my-8 max-h-[92%] sm:max-h-[90vh] overflow-y-auto flex flex-col',
          maxWidthClasses[maxWidth],
          className
        )}
      >
        <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-border sm:hidden" aria-hidden="true" />

        {(title || description) && (
          <div className="mb-5 pr-8">
            {title && (
              <h3 id={titleId} className="text-lg font-semibold leading-snug text-foreground">
                {title}
              </h3>
            )}
            {description && (
              <p className="mt-1 text-[13px] text-text-muted">
                {description}
              </p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 sm:right-4 sm:top-4 flex h-10 w-10 sm:h-auto sm:w-auto items-center justify-center rounded-md sm:p-1.5 text-text-muted hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
          aria-label="Đóng"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
