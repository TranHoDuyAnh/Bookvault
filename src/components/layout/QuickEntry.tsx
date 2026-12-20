'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

type Entry = 'weight' | 'task' | 'date' | 'habit' | 'media' | 'money' | 'wishlist' | 'workspace-note';

function ConsumeQuickEntry({ entry, open }: { entry: Entry; open: () => void }) {
  const params = useSearchParams();
  const active = params.get('add') === entry;

  useEffect(() => {
    if (!active) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('add') !== entry) return;
    url.searchParams.delete('add');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    open();
  }, [active, entry, open]);

  return null;
}

export function QuickEntry(props: { entry: Entry; open: () => void }) {
  return <Suspense fallback={null}><ConsumeQuickEntry {...props} /></Suspense>;
}
