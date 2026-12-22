import { createClient } from '@/lib/supabase/client';

export interface Todo {
  id: string;
  title: string;
  done_at: string | null;
  created_at: string;
}

function todoError(error: { code?: string; message: string }) {
  if (error.code === '42P01' || error.code === 'PGRST205') return new Error('Để bật Việc hôm nay, hãy chạy SQL trong db/28-todos.md trên Supabase.');
  return new Error(error.message);
}

/** Everything still open, plus what was ticked off today (Vietnam time). */
export async function getTodos(userId: string, today: string): Promise<Todo[]> {
  const { data, error } = await createClient().from('todos').select('id,title,done_at,created_at')
    .eq('user_id', userId).or(`done_at.is.null,done_at.gte.${today}T00:00:00+07:00`)
    .order('created_at').order('id');
  if (error) throw todoError(error);
  return data as Todo[];
}

export async function addTodo(userId: string, title: string) {
  const { error } = await createClient().from('todos').insert({ user_id: userId, title } as never);
  if (error) throw todoError(error);
}

export async function setTodoDone(userId: string, id: string, done: boolean) {
  const { error } = await createClient().from('todos').update({ done_at: done ? new Date().toISOString() : null } as never)
    .eq('user_id', userId).eq('id', id);
  if (error) throw todoError(error);
}

export async function removeTodo(userId: string, id: string) {
  const { error } = await createClient().from('todos').delete().eq('user_id', userId).eq('id', id);
  if (error) throw todoError(error);
}
