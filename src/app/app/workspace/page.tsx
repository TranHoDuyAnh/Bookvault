'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { BriefcaseBusiness, NotebookPen } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { WorkspaceCareer } from '@/components/workspace/WorkspaceCareer';
import { WorkspaceNotes } from '@/components/workspace/WorkspaceNotes';
import { useUser } from '@/hooks/useUser';

function WorkspaceContent({ userId }: { userId: string }) {
  const [selected, setSection] = useState<'notes' | 'career'>('notes');
  const params = useSearchParams();
  const openingNote = params.has('note') || params.get('add') === 'workspace-note';
  const section = openingNote ? 'notes' : selected;
  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="app-page-title">Không gian cá nhân</h1>
        <div role="group" aria-label="Phân hệ" className="flex gap-1 rounded-xl border border-border bg-card p-1">
          <Button type="button" size="sm" variant={section === 'notes' ? 'secondary' : 'ghost'} aria-pressed={section === 'notes'} onClick={() => setSection('notes')}>
            <NotebookPen aria-hidden="true" className="size-4" /> Ghi chú
          </Button>
          <Button type="button" size="sm" variant={section === 'career' ? 'secondary' : 'ghost'} aria-pressed={section === 'career'} onClick={() => setSection('career')}>
            <BriefcaseBusiness aria-hidden="true" className="size-4" /> Sự nghiệp
          </Button>
        </div>
      </header>
      {section === 'notes' ? <WorkspaceNotes userId={userId} onOpenNotes={() => setSection('notes')} />
        : <WorkspaceCareer userId={userId} />}
    </div>
  );
}

export default function WorkspacePage() {
  const { user, loading } = useUser();
  if (loading) return <Skeleton className="h-48 rounded-2xl" />;
  if (!user) return <ErrorState title="Bạn cần đăng nhập" description="Đăng nhập để mở không gian cá nhân." />;
  return <Suspense fallback={<Skeleton className="h-48 rounded-2xl" />}><WorkspaceContent key={user.id} userId={user.id} /></Suspense>;
}
