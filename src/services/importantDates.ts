import { createClient } from '@/lib/supabase/client';
import type { ImportantDate } from '@/types/database';

export async function getImportantDates(userId: string): Promise<ImportantDate[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('important_dates')
    .select('*')
    .eq('user_id', userId)
    .order('event_date', { ascending: true });
  
  if (error) throw new Error(error.message);
  return (data || []) as ImportantDate[];
}

function saveError(error: { message: string; code?: string }) {
  if (error.code === 'PGRST204' && /calendar_system|reminder_enabled/.test(error.message)) {
    return new Error('Hãy chạy SQL trong db/11-important-dates.md trên Supabase để lưu tùy chọn này.');
  }
  return new Error(error.message);
}

export async function createImportantDate(payload: Partial<ImportantDate>): Promise<ImportantDate> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('important_dates')
    .insert(payload as never)
    .select('*')
    .single();
  if (error) throw saveError(error);
  return data as ImportantDate;
}

export async function updateImportantDate(id: string, updates: Partial<ImportantDate>): Promise<ImportantDate> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('important_dates')
    .update(updates as never)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw saveError(error);
  return data as ImportantDate;
}

export async function deleteImportantDate(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('important_dates').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
