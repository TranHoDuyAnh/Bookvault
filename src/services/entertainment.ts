import { createClient } from '@/lib/supabase/client';
import type { MediaEntry } from '@/types/database';

export async function getMediaEntries(userId: string): Promise<MediaEntry[]> {
  const supabase = createClient();
  const entries: MediaEntry[] = [];
  const pageSize = 500;

  for (let start = 0; ; start += pageSize) {
    const { data, error } = await supabase
      .from('media_entries')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(start, start + pageSize - 1);

    if (error) throw new Error(error.message);
    const page = (data ?? []) as MediaEntry[];
    entries.push(...page);
    if (page.length < pageSize) return entries;
  }
}

export async function createMediaEntry(payload: Partial<MediaEntry>): Promise<MediaEntry> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('media_entries')
    .insert(payload as never)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as MediaEntry;
}

export async function updateMediaEntry(id: string, updates: Partial<MediaEntry>): Promise<MediaEntry> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('media_entries')
    .update({ ...updates, updated_at: new Date().toISOString() } as never)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as MediaEntry;
}

export async function deleteMediaEntry(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('media_entries').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
