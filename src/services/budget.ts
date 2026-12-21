import { createClient } from '@/lib/supabase/client';
import type { BudgetAmounts, BudgetFund, BudgetSnapshot, BudgetWeekLimits, BudgetWeekSnapshot } from '@/types/budget';

export type BudgetAction =
  | { type: 'save'; amounts: BudgetAmounts }
  | { type: 'check'; item: string; checked: boolean }
  | { type: 'surplus'; move: boolean };

function budgetError(error: { code?: string; message: string }) {
  if (error.code === '23505') return new Error('Tên quỹ này đã có.');
  if (['PGRST202', '42P01', '42883', '42703'].includes(error.code ?? '')) {
    return new Error('Chạy db/21-personal-budget.sql và db/22-budget-funds-and-weeks.sql trên Supabase để dùng ngân sách tuần và quỹ riêng.');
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
      p_allocations: value.allocations,
    });
    if (error) throw budgetError(error);
    return;
  }

  const { error } = action.type === 'check'
    ? await db.rpc('personal_budget_mark', { p_start: start, p_item: action.item, p_checked: action.checked })
    : await db.rpc('personal_budget_move_surplus', { p_start: start, p_move: action.move });
  if (error) throw budgetError(error);
}

export async function getBudgetFunds(): Promise<BudgetFund[]> {
  const { data, error } = await createClient().rpc('personal_budget_fund_catalog');
  if (error) throw budgetError(error);
  return data as BudgetFund[];
}

export async function addBudgetFund(name: string) {
  const { error } = await createClient().rpc('personal_budget_add_fund', { p_name: name });
  if (error) throw budgetError(error);
}

export async function archiveBudgetFund(id: string, archived: boolean) {
  const { error } = await createClient().rpc('personal_budget_fund_archive', { p_fund: id, p_archived: archived });
  if (error) throw visibilityError(error);
}

export async function getBudgetWeek(start: string): Promise<BudgetWeekSnapshot> {
  const { data, error } = await createClient().rpc('personal_budget_week_snapshot', { p_start: start });
  if (error) throw budgetWeekError(error);
  return data as BudgetWeekSnapshot;
}

export async function budgetWeekEnabled(enabled: boolean | null): Promise<boolean> {
  const { data, error } = await createClient().rpc('personal_budget_week_enabled', { p_enabled: enabled });
  if (error?.code === 'PGRST202' || error?.code === '42883') {
    throw new Error('Chạy db/27-budget-week-preference.sql trên Supabase để bật hoặc tắt Ngân sách tuần.');
  }
  if (error) throw new Error(error.message);
  return data as boolean;
}

export async function saveBudgetWeek(start: string, { revision, limits, reserve }: BudgetWeekLimits) {
  const { error } = await createClient().rpc('personal_budget_week_save', {
    p_start: start, p_limits: limits, p_reserve: reserve, p_revision: revision,
  });
  if (error) throw budgetWeekError(error);
}

function budgetWeekError(error: { code?: string; message: string }) {
  if (error.code === 'PGRST202' || error.code === '42883') {
    return new Error('Chạy db/23-editable-budget-weeks.sql sau bước 22 trên Supabase để tùy chỉnh ngân sách tuần.');
  }
  return new Error(error.message);
}

function visibilityError(error: { code?: string; message: string }) {
  if (error.code === 'PGRST202' || error.code === '42883') {
    return new Error('Chạy db/24-hide-budget-weeks-and-delete-funds.sql sau bước 23 trên Supabase.');
  }
  return new Error(error.message);
}
