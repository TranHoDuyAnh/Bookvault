'use client';

import React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';

export function PullToRefreshIndicator() {
  const queryClient = useQueryClient();
  const { pull, refreshing, triggerDistance } = usePullToRefresh(() =>
    queryClient.refetchQueries({ type: 'active' })
  );

  const visible = pull > 8 || refreshing;
  if (!visible) return null;

  const progress = Math.min(1, pull / triggerDistance);
  const offset = refreshing ? 24 : pull * 0.6;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center lg:hidden"
      style={{ top: 'calc(env(safe-area-inset-top) + 56px)' }}
      aria-hidden="true"
    >
      <div
        className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card shadow-md"
        style={{ transform: `translateY(${offset}px)`, opacity: refreshing ? 1 : progress }}
      >
        <RefreshCw
          className={refreshing ? 'h-4 w-4 animate-spin text-primary' : 'h-4 w-4 text-text-muted'}
          style={refreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }}
        />
      </div>
    </div>
  );
}
