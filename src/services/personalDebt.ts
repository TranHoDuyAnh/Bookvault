import { DEFAULT_DEBT_TIMING, type DebtTiming } from '@/lib/debtFundingPlan';
import { createClient } from '@/lib/supabase/client';

export interface PersonalDebt {
  id: string;
  name: string;
  due_on: string | null;
  installment_count?: number;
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
  | { type: 'save'; id: string; name: string; remaining: number; expectedRemaining: string | null; dueOn: string | null; installmentCount: number }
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
  if (action.type === 'save') {
    const fields = {
      p_id: action.id, p_name: action.name, p_remaining: action.remaining,
      p_due_on: action.dueOn, p_expected_remaining: action.expectedRemaining,
    };
    const { error } = await db.rpc('personal_debt_save', { ...fields, p_installment_count: action.installmentCount });
    if (!error) return;
    if (error.code === '23514' && error.message.includes('personal_debts_installment_schedule')) {
      throw new Error('Kiểm tra ngày đến hạn kỳ đầu và số kỳ trả.');
    }
    if (error.code !== 'PGRST202' && error.code !== '42883') throw personalDebtError(error);
    if (action.installmentCount > 1) {
      throw new Error('Hãy chạy db/19-personal-debt-installments.sql trên Supabase để lưu khoản nợ nhiều kỳ.');
    }
    const previous = await db.rpc('personal_debt_save', fields);
    if (previous.error) throw personalDebtError(previous.error);
    return;
  }

  const { error } = action.type === 'remove'
    ? await db.rpc('personal_debt_remove', { p_id: action.id })
    : await db.rpc('personal_debt_record', {
      p_id: action.id, p_kind: action.kind, p_amount: action.amount, p_recorded_on: action.date,
      p_debt_id: action.debtId, p_from_fund: action.fromFund,
    });
  if (error) throw personalDebtError(error);
}

export async function getPersonalDebtTiming(userId: string): Promise<DebtTiming> {
  const { data, error } = await createClient().from('personal_debt_timing')
    .select('statement_day,card_due_day,payday').eq('user_id', userId).maybeSingle();
  if (error && !missingTimingTable(error)) throw new Error(error.message);
  return (data as DebtTiming | null) ?? DEFAULT_DEBT_TIMING;
}

export async function savePersonalDebtTiming(userId: string, timing: DebtTiming) {
  const { error } = await createClient().from('personal_debt_timing').upsert({ user_id: userId, ...timing } as never);
  if (error && missingTimingTable(error)) throw new Error('Chạy db/20-personal-debt-timing.sql trên Supabase để lưu lịch riêng.');
  if (error) throw new Error(error.message);
}

function missingTimingTable(error: { code?: string }) {
  return error.code === 'PGRST205' || error.code === '42P01';
}
