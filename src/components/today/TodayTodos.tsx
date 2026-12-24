'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { Check, ListTodo, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useUser } from '@/hooks/useUser';
import { cn } from '@/lib/utils';
import { vietnamDateKey } from '@/lib/vietnamCalendar';
import { addTodo, getTodos, removeTodo, setTodoDone, type Todo } from '@/services/todos';

export function TodayTodos({ today, compact = false }: { today: string; compact?: boolean }) {
  const { user } = useUser();
  const client = useQueryClient();
  const [title, setTitle] = useState('');
  const [expanded, setExpanded] = useState(false);
  const todos = useQuery({
    queryKey: ['todos', user?.id, today],
    queryFn: () => getTodos(user!.id, today),
    enabled: !!user,
    retry: false,
  });
  const change = useMutation({
    mutationFn: (action: () => Promise<void>) => action(),
    onSuccess: () => client.invalidateQueries({ queryKey: ['todos'] }),
    onError: (error) => toast.error(error.message),
  });
  // Open items first; ticked ones sink to the bottom.
  const rows = [...(todos.data ?? [])].sort((a, b) => Number(!!a.done_at) - Number(!!b.done_at));

  function add(event: FormEvent) {
    event.preventDefault();
    const text = title.trim();
    if (!user || !text || change.isPending) return;
    change.mutate(() => addTodo(user.id, text), { onSuccess: () => setTitle('') });
  }

  function remove(todo: Todo) {
    if (!user) return;
    change.mutate(() => removeTodo(user.id, todo.id), {
      onSuccess: () => toast.success('Đã xoá việc.', {
        action: todo.done_at ? undefined : { label: 'Hoàn tác', onClick: () => change.mutate(() => addTodo(user.id, todo.title)) },
      }),
    });
  }

  return (
    <section aria-labelledby="today-todos-title" className="min-w-0 space-y-3 rounded-3xl border border-border bg-card p-4 sm:px-5">
      <h2 id="today-todos-title" className="flex items-center gap-2 text-base font-bold text-foreground">
        <ListTodo aria-hidden="true" className="size-4 text-text-muted" /> Việc hôm nay
      </h2>
      {todos.isError ? (
        <p role="alert" className="text-sm text-text-secondary">{todos.error.message}{' '}
          <button type="button" onClick={() => void todos.refetch()} className="font-medium text-primary hover:underline">Thử lại</button>
        </p>
      ) : (
        <>
          <form onSubmit={add} className="flex gap-2">
            <Input aria-label="Việc cần làm" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder="Gõ việc rồi nhấn Enter…" enterKeyHint="done" />
            <Button type="submit" aria-label="Thêm việc hôm nay" disabled={!user || !title.trim() || change.isPending} className="shrink-0"><Plus aria-hidden="true" className="size-4" /></Button>
          </form>
          {todos.isLoading ? <Skeleton className="h-10 w-full" /> : rows.length > 0 && (
            <ul id="today-todo-list" className="divide-y divide-border">
              {rows.map((todo, index) => {
                const done = !!todo.done_at;
                const created = vietnamDateKey(new Date(todo.created_at));
                return (
                  <li key={todo.id} className={cn('items-center gap-2', compact && !expanded && index >= 3
                    ? 'hidden sm:[@media(hover:hover)_and_(pointer:fine)]:flex lg:flex' : 'flex')}>
                    <button type="button" role="checkbox" aria-checked={done} aria-label={todo.title} disabled={change.isPending}
                      onClick={() => user && change.mutate(() => setTodoDone(user.id, todo.id, !done))}
                      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-ring">
                      <span className={cn('grid size-6 place-items-center rounded-full border', done ? 'border-success bg-success text-background' : 'border-input')}>
                        {done && <Check aria-hidden="true" className="size-4" />}
                      </span>
                    </button>
                    <div className="min-w-0 flex-1 py-2">
                      <p className={cn('wrap-break-word text-sm', done ? 'text-text-muted line-through' : 'text-foreground')}>{todo.title}</p>
                      {!done && created < today && <p className="text-xs text-warning">Còn lại từ {format(parseISO(created), 'dd/MM')}</p>}
                    </div>
                    <button type="button" aria-label={`Xoá ${todo.title}`} disabled={change.isPending} onClick={() => remove(todo)}
                      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-text-muted hover:bg-accent hover:text-foreground">
                      <X aria-hidden="true" className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {compact && !todos.isLoading && rows.length > 3 && (
            <Button type="button" size="sm" variant="ghost" className="min-h-11 sm:[@media(hover:hover)_and_(pointer:fine)]:hidden lg:hidden"
              aria-controls="today-todo-list" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Thu gọn việc hôm nay' : `Xem thêm ${rows.length - 3} việc`}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
