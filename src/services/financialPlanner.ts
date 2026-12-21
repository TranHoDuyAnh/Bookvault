import { createClient } from '@/lib/supabase/client';
import { deleteMoneyEntry } from '@/services/money';
import type { DebtPayment, FinancialPlanSettings, FinancialPlanSnapshot, MoneyDebtDraft } from '@/types/financialPlanner';

function planError(error: { code?: string; message: string }) {
  if (['42P01', '42883', 'PGRST202', 'PGRST205'].includes(error.code ?? '')) {
    return new Error('Hãy cập nhật Supabase theo hướng dẫn trong db/17-money-accounts.md.');
  }
  if (error.code === '23503') return new Error('Kiểm tra tài khoản trả nợ và các lần trả đã ghi.');
  return new Error(error.message);
}

export async function getFinancialPlan(): Promise<FinancialPlanSnapshot> {
  const { data, error } = await createClient().rpc('money_plan_snapshot');
  if (error) throw planError(error);
  return data as FinancialPlanSnapshot;
}

export type FinancialPlanAction =
  | { type: 'settings'; draft: Pick<FinancialPlanSettings, 'target_on'> }
  | { type: 'debt'; draft: MoneyDebtDraft & { auto_account_id: string | null }; id?: string }
  | { type: 'remove-debt'; id: string }
  | { type: 'payment'; draft: DebtPayment; categoryId: string; accountId: string }
  | { type: 'undo-payment'; entryId: string };

export async function saveFinancialPlan(userId: string, action: FinancialPlanAction) {
  const db = createClient();
  switch (action.type) {
    case 'settings': {
      const { error } = await db.from('money_plan_settings').upsert({ ...action.draft, user_id: userId } as never);
      if (error) throw planError(error);
      return;
    }
    case 'debt': {
      const table = db.from('money_debts');
      const write = action.id ? table.update(action.draft as never).eq('id', action.id).eq('user_id', userId)
        : table.insert({ ...action.draft, user_id: userId } as never);
      const { error } = await write.select('id').single();
      if (error) throw planError(error);
      return;
    }
    case 'remove-debt': {
      const { error } = await db.from('money_debts').delete().eq('id', action.id).eq('user_id', userId).select('id').single();
      if (error) throw planError(error);
      return;
    }
    case 'payment': {
      const { draft, categoryId, accountId } = action;
      const { error } = await db.rpc('money_plan_record_payment', {
        p_entry: draft.entry_id, p_debt: draft.debt_id, p_category: categoryId, p_account: accountId,
        p_due_on: draft.due_on, p_paid_on: draft.paid_on, p_principal: draft.principal, p_charge: draft.charge,
      });
      if (error) throw planError(error);
      return;
    }
    case 'undo-payment': return deleteMoneyEntry(userId, action.entryId);
  }
}
