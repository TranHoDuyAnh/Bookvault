'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AppToaster } from './AppToaster';

const WIDTHS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
};

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  maxWidth?: keyof typeof WIDTHS;
  placement?: 'sheet' | 'top';
  initialFocus?: React.RefObject<HTMLElement | null>;
}

export function Modal({
  isOpen, onClose, title, description, children, className,
  maxWidth = 'lg', placement = 'sheet', initialFocus,
}: ModalProps) {
  const titleId = React.useId();
  const descriptionId = React.useId();
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const pressedBackdrop = React.useRef(false);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const previous = document.activeElement;
    const viewport = window.visualViewport;
    const updateViewport = () => {
      if (!viewport) return;
      dialog.style.setProperty('--dialog-height', `${viewport.height}px`);
      dialog.style.setProperty('--dialog-top', `${viewport.offsetTop}px`);
    };

    updateViewport();
    dialog.showModal();
    (initialFocus?.current ?? headingRef.current)?.focus({ preventScroll: true });
    viewport?.addEventListener('resize', updateViewport);
    viewport?.addEventListener('scroll', updateViewport);

    return () => {
      viewport?.removeEventListener('resize', updateViewport);
      viewport?.removeEventListener('scroll', updateViewport);
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [isOpen, initialFocus]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => { if (event.target === event.currentTarget) { event.preventDefault(); onClose(); } }}
      onPointerDown={(event) => { pressedBackdrop.current = event.target === event.currentTarget; }}
      onClick={(event) => { if (event.target === event.currentTarget && pressedBackdrop.current) onClose(); }}
      className={cn('homebase-dialog fixed inset-x-0 top-[var(--dialog-top,0px)] m-0 h-[var(--dialog-height,100dvh)] max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 open:flex open:justify-center',
        placement === 'top' ? 'items-start app-gutter pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:pt-[8dvh]' : 'items-end sm:items-center sm:p-4')}
    >
      <div className={cn('flex max-h-full w-full min-w-0 flex-col border border-border bg-popover text-popover-foreground shadow-lg', WIDTHS[maxWidth],
        placement === 'top' ? 'rounded-2xl' : 'max-h-[calc(100%_-_env(safe-area-inset-top)_-_0.75rem)] animate-sheet-up rounded-t-[1.5rem] sm:max-h-full sm:animate-none sm:rounded-2xl',
        className)}>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-2 sm:px-6 sm:py-3">
          <div className="min-w-0 py-2">
            {title && <h2 id={titleId} ref={headingRef} tabIndex={-1} className="wrap-break-word text-lg font-bold leading-snug tracking-tight focus:outline-none">{title}</h2>}
            {description && <p id={descriptionId} className="mt-1 text-sm text-text-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng"
            className="grid size-11 shrink-0 place-items-center rounded-xl text-text-secondary hover:bg-accent hover:text-foreground">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
          {children}
        </div>
      </div>
      <AppToaster dialog />
    </dialog>
  );
}
