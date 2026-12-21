import { createClient } from '@/lib/supabase/client';

export interface PersonalDebt {
  id: string;
  name: string;
  due_on: string | null;
  remaining_amount: string;
  paid_amount: string;
}

export type DebtEventKind = 'FUND_IN' | 'FUND_OUT' | 'PAYMENT';

interface DebtEvent {
  id: string;
  kind: DebtEventKind;
  amount: number;
  from_fund: boolean;
  recorded_on: string;
  debt_name: string | null;
}

interface DebtSnapshot {
  fund_amount: string;
  debts: PersonalDebt[];
  events: DebtEvent[];
}

export type PersonalDebtAction =
  | { type: 'save'; id: string; name: string; remaining: number; expectedRemaining: string | null; dueOn: string | null }
  | { type: 'remove'; id: string }
  | { type: 'record'; id: string; kind: DebtEventKind; amount: number; date: string; debtId: string | null; fromFund: boolean };

function personalDebtError(error: { code?: string; message: string }) {
  if (['PGRST202', '42883', '42P01'].includes(error.code ?? '')) {
    return new Error('Hãy chạy db/18-personal-debt.sql trên Supabase để bật tab Nợ.');
  }
  return new Error(error.message);
}

export async function getPersonalDebt(): Promise<DebtSnapshot> {
  const { data, error } = await createClient().rpc('personal_debt_snapshot');
  if (error) throw personalDebtError(error);
  return data as DebtSnapshot;
}

export async function savePersonalDebt(action: PersonalDebtAction) {
  const db = createClient();
  const { error } = action.type === 'save'
    ? await db.rpc('personal_debt_save', { p_id: action.id, p_name: action.name, p_remaining: action.remaining, p_due_on: action.dueOn,
        p_expected_remaining: action.expectedRemaining })
    : action.type === 'remove'
      ? await db.rpc('personal_debt_remove', { p_id: action.id })
      : await db.rpc('personal_debt_record', {
        p_id: action.id, p_kind: action.kind, p_amount: action.amount, p_recorded_on: action.date,
        p_debt_id: action.debtId, p_from_fund: action.fromFund,
      });
  if (error) throw personalDebtError(error);
}
