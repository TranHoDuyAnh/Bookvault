import { createClient } from '@/lib/supabase/client';
import type { GroceryCheck, MealRecipe, PlannedMeal } from '@/lib/mealPlanner';

export interface MealPlanData {
  recipes: MealRecipe[];
  meals: PlannedMeal[];
  checks: GroceryCheck[];
}

function checkError(error: { code?: string; message: string } | null) {
  if (!error) return;
  if (error.code === '42P01' || error.code === 'PGRST205') {
    throw new Error('Tính năng Đi chợ chưa được bật trên máy chủ.');
  }
  throw new Error(error.message);
}

export async function getMealPlan(userId: string, monday: string, sunday: string): Promise<MealPlanData> {
  const supabase = createClient();
  const [recipes, meals, checks] = await Promise.all([
    supabase.from('meal_recipes').select('id,title,ingredients').eq('user_id', userId).order('title').order('id'),
    supabase.from('meal_plan_entries').select('id,meal_date,recipe_id').eq('user_id', userId)
      .gte('meal_date', monday).lte('meal_date', sunday).order('meal_date').order('created_at').order('id'),
    supabase.from('meal_grocery_checks').select('item_key,amount_tag').eq('user_id', userId).eq('week_start', monday),
  ]);
  checkError(recipes.error ?? meals.error ?? checks.error);
  return {
    recipes: (recipes.data ?? []) as MealRecipe[],
    meals: (meals.data ?? []) as PlannedMeal[],
    checks: (checks.data ?? []) as GroceryCheck[],
  };
}

export async function saveMealRecipe(userId: string, recipe: Omit<MealRecipe, 'id'>, id?: string): Promise<MealRecipe> {
  const table = createClient().from('meal_recipes');
  const mutation = id
    ? table.update(recipe).eq('user_id', userId).eq('id', id)
    : table.insert({ ...recipe, user_id: userId });
  const { data, error } = await mutation.select('id,title,ingredients').single();
  checkError(error);
  return data as MealRecipe;
}

export async function addPlannedMeal(userId: string, meal: PlannedMeal) {
  const { error } = await createClient().from('meal_plan_entries').upsert(
    { ...meal, user_id: userId },
    { onConflict: 'id', ignoreDuplicates: true },
  );
  checkError(error);
}

export async function removePlannedMeal(userId: string, id: string) {
  const { error } = await createClient().from('meal_plan_entries').delete().eq('user_id', userId).eq('id', id);
  checkError(error);
}

export async function setGroceryCheck(userId: string, monday: string, check: GroceryCheck, bought: boolean) {
  const table = createClient().from('meal_grocery_checks');
  const { error } = bought
    ? await table.upsert({ ...check, user_id: userId, week_start: monday })
    : await table.delete().eq('user_id', userId).eq('week_start', monday)
      .eq('item_key', check.item_key).eq('amount_tag', check.amount_tag);
  checkError(error);
}
