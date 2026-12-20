import { createClient } from '@/lib/supabase/client';
import type { CashKind, CashSettings, FinancialCashSnapshot, ScheduleRuleDraft, SpendingLimitDraft } from '@/types/financialCashflow';
import type { MoneyEntry } from '@/types/money';

function cashPlanError(error: { code?: string; message: string }) {
  if (['42P01', '42883', 'PGRST202', 'PGRST205'].includes(error.code ?? '')) {
    return new Error('Để bật ngân sách và dòng tiền, hãy chạy db/17-financial-cashflow.sql trên Supabase.');
  }
  if (error.code === '23505' && /money_spending_limits/.test(error.message)) return new Error('Đã có hạn mức cho kỳ và danh mục này.');
  if (error.code === '23503') return new Error('Lịch đã có kỳ được xử lý. Hãy đặt ngày kết thúc để ngừng dự báo các kỳ mới.');
  return new Error(error.message);
}

export async function getFinancialCashflow(budgetOn: string, days: number): Promise<FinancialCashSnapshot> {
  const { data, error } = await createClient().rpc('money_cash_snapshot', { p_budget_on: budgetOn, p_days: days });
  if (error) throw cashPlanError(error);
  return data as FinancialCashSnapshot;
}

export async function getScheduleLinkable(day: string, kind: CashKind): Promise<Pick<MoneyEntry, 'id' | 'amount' | 'note' | 'entry_date' | 'category_id'>[]> {
  const { data, error } = await createClient().rpc('money_schedule_linkable', { p_day: day, p_kind: kind });
  if (error) throw cashPlanError(error);
  return data as MoneyEntry[];
}

export type CashflowAction =
  | { type: 'opening'; settings: CashSettings }
  | { type: 'save-budget'; id?: string; draft: SpendingLimitDraft }
  | { type: 'save-rule'; id?: string; draft: ScheduleRuleDraft }
  | { type: 'delete-budget' | 'delete-rule'; id: string }
  | { type: 'resolve'; ruleId: string; dueOn: string; action: 'CREATE' | 'LINK' | 'SKIP' | 'UNDO';
      entryId?: string; amount?: number; paidOn?: string };

export async function saveFinancialCashflow(userId: string, action: CashflowAction) {
  const db = createClient();

  switch (action.type) {
    case 'opening': {
      const { error } = await db.from('money_cash_settings').upsert({ user_id: userId, ...action.settings } as never);
      if (error) throw cashPlanError(error);
      return;
    }
    case 'save-budget':
    case 'save-rule': {
      const table = db.from(action.type === 'save-budget' ? 'money_spending_limits' : 'money_schedule_rules');
      const write = action.id ? table.update(action.draft as never).eq('user_id', userId).eq('id', action.id)
        : table.insert({ ...action.draft, user_id: userId } as never);
      const { error } = await write.select('id').single();
      if (error) throw cashPlanError(error);
      return;
    }
    case 'delete-budget':
    case 'delete-rule': {
      const { error } = await db.from(action.type === 'delete-budget' ? 'money_spending_limits' : 'money_schedule_rules')
        .delete().eq('user_id', userId).eq('id', action.id).select('id').single();
      if (error) throw cashPlanError(error);
      return;
    }
    case 'resolve': {
      const { error } = await db.rpc('money_schedule_resolve', {
        p_rule: action.ruleId, p_due: action.dueOn, p_action: action.action,
        p_entry: action.entryId ?? null, p_amount: action.amount ?? null, p_paid_on: action.paidOn ?? null,
      });
      if (error) throw cashPlanError(error);
    }
  }
}
