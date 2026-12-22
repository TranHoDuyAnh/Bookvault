import { fitnessDate, shiftFitnessDate, WEIGHT_HISTORY_DAYS } from '@/lib/fitness';
import { createClient } from '@/lib/supabase/client';
import type {
  BodyMetric,
  WorkoutItem,
  WorkoutKind,
  WorkoutSession,
  WorkoutSet,
  WorkoutSlot,
  WorkoutTemplate,
} from '@/types/database';

// ---------- Templates ----------

export interface TemplateInput {
  name: string;
  kind: WorkoutKind;
  rounds: number;
  slot: WorkoutSlot;
  weekdays: number[];
  notes: string | null;
  items: WorkoutItem[];
  calories?: number | null;
  is_active?: boolean;
}

function templateError(error: { code?: string; message: string }) {
  if (error.code === 'PGRST204' && error.message.includes('calories')) return new Error('Để lưu calo, hãy chạy SQL trong db/29-workout-calories.md trên Supabase.');
  return new Error(error.message);
}

export async function getWorkoutTemplates(userId: string): Promise<WorkoutTemplate[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_templates')
    .select('*')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []) as WorkoutTemplate[];
}

export async function createWorkoutTemplate(
  userId: string,
  input: TemplateInput
): Promise<WorkoutTemplate> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_templates')
    .insert({ ...input, user_id: userId } as never)
    .select('*')
    .single();
  if (error) throw templateError(error);
  return data as WorkoutTemplate;
}

export async function updateWorkoutTemplate(
  id: string,
  input: Partial<TemplateInput>
): Promise<WorkoutTemplate> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_templates')
    .update(input as never)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw templateError(error);
  return data as WorkoutTemplate;
}

export async function deleteWorkoutTemplate(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('workout_templates').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------- Sessions ----------

export async function startWorkoutSession(
  userId: string,
  template: WorkoutTemplate
): Promise<WorkoutSession> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_sessions')
    .insert({
      user_id: userId,
      template_id: template.id,
      name: template.name,
      plan: {
        kind: template.kind,
        rounds: template.rounds,
        notes: template.notes,
        items: template.items,
        ...(template.calories ? { calories: template.calories } : {}),
      },
    } as never)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as WorkoutSession;
}

export async function getWorkoutSession(id: string): Promise<WorkoutSession | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as WorkoutSession | null) ?? null;
}

export async function getOpenWorkoutSession(userId: string): Promise<WorkoutSession | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('user_id', userId)
    .is('finished_at', null)
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as WorkoutSession | null) ?? null;
}

export async function getRecentWorkoutSessions(
  userId: string,
  limit = 14
): Promise<WorkoutSession[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('user_id', userId)
    .not('finished_at', 'is', null)
    .order('started_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data || []) as WorkoutSession[];
}

export async function finishWorkoutSession(id: string, notes?: string | null): Promise<WorkoutSession> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_sessions')
    .update({ finished_at: new Date().toISOString(), ...(notes !== undefined ? { notes } : {}) } as never)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as WorkoutSession;
}

export async function deleteWorkoutSession(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('workout_sessions').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------- Sets ----------

export async function getSessionSets(sessionIds: string[]): Promise<WorkoutSet[]> {
  if (sessionIds.length === 0) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_sets')
    .select('*')
    .in('session_id', sessionIds)
    .order('set_index', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []) as WorkoutSet[];
}

export interface SaveSetInput {
  userId: string;
  sessionId: string;
  itemName: string;
  setIndex: number;
  reps: number | null;
  seconds: number | null;
  weightKg: number | null;
}

export async function saveWorkoutSet(input: SaveSetInput): Promise<WorkoutSet> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('workout_sets')
    .upsert(
      {
        user_id: input.userId,
        session_id: input.sessionId,
        item_name: input.itemName,
        set_index: input.setIndex,
        reps: input.reps,
        seconds: input.seconds,
        weight_kg: input.weightKg,
      } as never,
      { onConflict: 'session_id,item_name,set_index' }
    )
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as WorkoutSet;
}

export async function deleteWorkoutSet(
  sessionId: string,
  itemName: string,
  setIndex: number
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('workout_sets')
    .delete()
    .eq('session_id', sessionId)
    .eq('item_name', itemName)
    .eq('set_index', setIndex);
  if (error) throw new Error(error.message);
}

/**
 * Earlier sets of the given exercises (newest first), excluding the current session.
 * Used for "last time" hints and personal-record checks.
 */
export async function getExerciseHistory(
  userId: string,
  itemNames: string[],
  excludeSessionId?: string
): Promise<Record<string, WorkoutSet[]>> {
  const result: Record<string, WorkoutSet[]> = {};
  if (itemNames.length === 0) return result;

  const supabase = createClient();
  let query = supabase
    .from('workout_sets')
    .select('*')
    .eq('user_id', userId)
    .in('item_name', itemNames)
    .order('created_at', { ascending: false })
    .limit(1500);
  if (excludeSessionId) query = query.neq('session_id', excludeSessionId);

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  for (const row of (data || []) as WorkoutSet[]) {
    (result[row.item_name] ||= []).push(row);
  }
  return result;
}

/** Sets from the most recent session that contained this exercise, ordered by set. */
export function lastSessionSets(history: WorkoutSet[] | undefined): WorkoutSet[] {
  if (!history || history.length === 0) return [];
  const latestSession = history[0].session_id;
  return history
    .filter((s) => s.session_id === latestSession)
    .sort((a, b) => a.set_index - b.set_index);
}

// ---------- Body metrics ----------

export async function getBodyMetrics(userId: string): Promise<BodyMetric[]> {
  const supabase = createClient();
  const from = shiftFitnessDate(fitnessDate(new Date()), -WEIGHT_HISTORY_DAYS);
  const { data, error } = await supabase
    .from('body_metrics')
    .select('*')
    .eq('user_id', userId)
    .gte('metric_date', from)
    .order('metric_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as BodyMetric[];
}

export async function recordWeight(input: {
  userId: string;
  measuredAt: Date;
  weightKg: number;
}): Promise<BodyMetric> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('body_metrics')
    .insert({
      user_id: input.userId,
      metric_date: fitnessDate(input.measuredAt),
      measured_at: input.measuredAt.toISOString(),
      weight_kg: input.weightKg,
    } as never)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as BodyMetric;
}
