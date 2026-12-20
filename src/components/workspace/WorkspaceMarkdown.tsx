'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ImageOff } from 'lucide-react';
import Markdown, { defaultUrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { workspaceImagePath, workspaceImageSource } from '@/lib/workspace';
import { getWorkspaceImageUrl } from '@/services/workspace';

function NoteImage({ uri, alt, scope }: { uri: string; alt: string; scope: string }) {
  const path = workspaceImagePath(uri, scope);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const image = useQuery({
    queryKey: ['workspace-image', path],
    queryFn: () => path ? getWorkspaceImageUrl(path) : Promise.resolve(null),
    enabled: !!path, staleTime: 240_000, refetchInterval: 240_000, retry: false,
  });
  const src = path ? image.data : workspaceImageSource(uri, scope);

  if (!src || src === failedUrl) {
    return <span role="status" className="inline-flex items-center gap-1 text-sm text-text-muted">
      <ImageOff aria-hidden="true" className="size-4" /> {path && image.isPending ? 'Đang tải ảnh…' : alt || 'Ảnh không khả dụng'}
    </span>;
  }
  return (
    // Private images use expiring signed URLs. External images are loaded in the browser.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
      onError={() => setFailedUrl(src)} className="max-h-[36rem] max-w-full rounded-xl object-contain" />
  );
}

export function WorkspaceMarkdown({ body, scope }: { body: string; scope: string }) {
  return (
    <div className="min-w-0 space-y-3 wrap-break-word text-sm leading-relaxed text-foreground
      [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3
      [&_code]:rounded [&_code]:bg-secondary [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs
      [&_h1]:text-xl [&_h2]:text-lg [&_h3]:text-base [&_:is(h1,h2,h3,h4,h5,h6)]:font-bold
      [&_hr]:border-border [&_ol]:list-decimal [&_ul]:list-disc [&_:is(ol,ul)]:pl-6 [&_li.task-list-item]:list-none
      [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-secondary [&_pre]:p-3
      [&_table]:w-full [&_table]:border-collapse [&_:is(th,td)]:border [&_:is(th,td)]:border-border [&_:is(th,td)]:px-3 [&_:is(th,td)]:py-1.5">
      <Markdown remarkPlugins={[remarkGfm]} skipHtml
        urlTransform={(url, key) => {
          if (key === 'src') return workspaceImageSource(url, scope);
          return defaultUrlTransform(url);
        }}
        components={{
          img: ({ src, alt }) => <NoteImage uri={typeof src === 'string' ? src : ''} alt={alt ?? ''} scope={scope} />,
          table: ({ children }) => <div className="max-w-full overflow-x-auto"><table>{children}</table></div>,
          a: ({ href, children }) => <a href={href || undefined} rel="noreferrer" target={href?.startsWith('#') ? undefined : '_blank'}>{children}</a>,
        }}>{body}</Markdown>
    </div>
  );
}
