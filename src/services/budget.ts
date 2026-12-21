import { createClient } from '@/lib/supabase/client';
import type { BudgetAmounts, BudgetCheck, BudgetSnapshot } from '@/types/budget';

export type BudgetAction =
  | { type: 'save'; amounts: BudgetAmounts }
  | { type: 'check'; item: BudgetCheck; checked: boolean }
  | { type: 'surplus'; move: boolean };

function budgetError(error: { code?: string; message: string }) {
  if (['PGRST202', '42P01', '42883', '42703'].includes(error.code ?? '')) {
    return new Error('Chạy db/21-personal-budget.sql trên Supabase để bật tab Ngân sách.');
  }
  return new Error(error.message);
}

export async function getBudgetSnapshot(start: string): Promise<BudgetSnapshot> {
  const { data, error } = await createClient().rpc('personal_budget_snapshot', { p_start: start });
  if (error) throw budgetError(error);
  return data as BudgetSnapshot;
}

export async function saveBudgetAction(start: string, action: BudgetAction) {
  const db = createClient();
  if (action.type === 'save') {
    const value = action.amounts;
    const { error } = await db.rpc('personal_budget_save', {
      p_start: start, p_expected: value.expected_salary, p_actual: value.actual_salary,
      p_debt: value.debt_amount, p_living: value.living_amount, p_reserve: value.reserve_amount, p_savings: value.savings_amount,
    });
    if (error) throw budgetError(error);
    return;
  }

  const { error } = action.type === 'check'
    ? await db.rpc('personal_budget_mark', { p_start: start, p_item: action.item, p_checked: action.checked })
    : await db.rpc('personal_budget_move_surplus', { p_start: start, p_move: action.move });
  if (error) throw budgetError(error);
}
