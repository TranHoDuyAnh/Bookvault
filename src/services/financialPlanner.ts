import { createClient } from '@/lib/supabase/client';
import { deleteMoneyEntry } from '@/services/money';
import type { DebtPayment, FinancialPlanSettings, FinancialPlanSnapshot, FundAllocation, MoneyDebtDraft } from '@/types/financialPlanner';

function planError(error: { code?: string; message: string }) {
  if (['42P01', '42883', 'PGRST202', 'PGRST205'].includes(error.code ?? '')) {
    return new Error('Để bật Kế hoạch tài chính, hãy chạy SQL trong db/16-financial-planner.md trên Supabase.');
  }
  if (error.code === '23503') return new Error('Hãy hoàn tác các lần trả nợ trước khi xóa khoản nợ.');
  if (error.code === '23505' && /money_funds_name_idx/.test(error.message)) return new Error('Tên quỹ này đã có.');
  return new Error(error.message);
}

export async function getFinancialPlan(month: string): Promise<FinancialPlanSnapshot> {
  const { data, error } = await createClient().rpc('money_plan_snapshot', { p_month: `${month}-01` });
  if (error) throw planError(error);
  return data as FinancialPlanSnapshot;
}

export type FinancialPlanAction =
  | { type: 'settings'; draft: FinancialPlanSettings }
  | { type: 'fund'; name: string; id?: string }
  | { type: 'debt'; draft: MoneyDebtDraft; id?: string }
  | { type: 'remove-debt'; id: string }
  | { type: 'salary'; entryId: string; allocations: Pick<FundAllocation, 'fund_id' | 'amount'>[];
      income?: { categoryId: string; amount: number; date: string } }
  | { type: 'payment'; draft: DebtPayment; categoryId: string }
  | { type: 'undo-payment'; entryId: string };

export async function saveFinancialPlan(userId: string, action: FinancialPlanAction) {
  const db = createClient();
  switch (action.type) {
    case 'settings': {
      const { error } = await db.from('money_plan_settings').upsert({ ...action.draft, user_id: userId } as never);
      if (error) throw planError(error);
      return;
    }
    case 'fund':
    case 'debt': {
      const table = db.from(action.type === 'fund' ? 'money_funds' : 'money_debts');
      const draft = action.type === 'fund' ? { name: action.name } : action.draft;
      const write = action.id ? table.update(draft as never).eq('id', action.id).eq('user_id', userId)
        : table.insert({ ...draft, user_id: userId } as never);
      const { error } = await write.select('id').single();
      if (error) throw planError(error);
      return;
    }
    case 'remove-debt': {
      const { error } = await db.from('money_debts').delete().eq('id', action.id).eq('user_id', userId).select('id').single();
      if (error) throw planError(error);
      return;
    }
    case 'salary': {
      const { error } = await db.rpc('money_plan_allocate_salary', {
        p_entry: action.entryId, p_lines: action.allocations,
        p_category: action.income?.categoryId ?? null, p_amount: action.income?.amount ?? null, p_date: action.income?.date ?? null,
      });
      if (error) throw planError(error);
      return;
    }
    case 'payment': {
      const { draft, categoryId } = action;
      const { error } = await db.rpc('money_plan_record_payment', {
        p_entry: draft.entry_id, p_debt: draft.debt_id, p_category: categoryId, p_due_on: draft.due_on,
        p_paid_on: draft.paid_on, p_principal: draft.principal, p_charge: draft.charge,
      });
      if (error) throw planError(error);
      return;
    }
    case 'undo-payment': return deleteMoneyEntry(userId, action.entryId);
  }
}
