'use client';

import { Toaster } from 'sonner';
import { useTheme } from '@/contexts/ThemeContext';

export function AppToaster({ dialog = false }: { dialog?: boolean }) {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      className={dialog ? 'homebase-dialog-toasts' : 'homebase-page-toasts'}
      theme={resolvedTheme}
      position={dialog ? 'top-center' : 'bottom-center'}
      mobileOffset={dialog ? { top: 'calc(0.75rem + env(safe-area-inset-top))' } : { bottom: 'calc(4.75rem + env(safe-area-inset-bottom))' }}
      closeButton
      toastOptions={{
        style: {
          borderRadius: '12px',
          background: 'var(--popover)',
          color: 'var(--popover-foreground)',
          border: '1px solid var(--border)',
          fontFamily: 'var(--font-sans)',
          fontSize: '13px',
        },
      }}
    />
  );
}
