'use client';

import { useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { cn } from '@/lib/utils';
import { wishlistHttpsUrl } from '@/lib/wishlist';

export function WishlistImage({ url, className, preview = false }: { url: string | null; className?: string; preview?: boolean }) {
  const src = url ? wishlistHttpsUrl(url) : null;
  const [failed, setFailed] = useState<string | null>(null);
  const unavailable = !!src && src === failed;

  return (
    <div className={cn('relative isolate grid aspect-square shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-secondary text-text-muted', className)}>
      <ShoppingBag aria-hidden="true" className="size-1/3 stroke-[1.4]" />
      {src && !unavailable && (
        // Product images come from user-entered hosts and load directly in the browser.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={preview ? 'Ảnh sản phẩm xem trước' : ''} loading={preview ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer" onError={() => setFailed(src)} className="absolute inset-0 size-full bg-card object-contain" />
      )}
      {preview && unavailable && <span role="status" className="absolute inset-x-1 bottom-1 text-center text-[10px]">Ảnh không tải được</span>}
    </div>
  );
}
