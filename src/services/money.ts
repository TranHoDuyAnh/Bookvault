import { createClient } from '@/lib/supabase/client';
import { moneyMonth } from '@/lib/money';
import type { AccountMoneyEntry, MoneyAccount, MoneyAccountDraft, MoneyCategory, MoneyCategoryDraft, MoneyEntryDraft, MoneyTransfer, MoneyTransferDraft } from '@/types/money';

const STARTERS = [
  { template_key: 'meals', kind: 'EXPENSE', name: 'Ăn uống', color: '#e79b46', icon: 'utensils' },
  { template_key: 'transport', kind: 'EXPENSE', name: 'Di chuyển', color: '#5688e9', icon: 'car' },
  { template_key: 'shopping', kind: 'EXPENSE', name: 'Mua sắm', color: '#db71aa', icon: 'shopping' },
  { template_key: 'home', kind: 'EXPENSE', name: 'Nhà cửa', color: '#9a82dc', icon: 'home' },
  { template_key: 'subs', kind: 'EXPENSE', name: 'Đăng ký', color: '#568d9a', icon: 'repeat' },
  { template_key: 'misc-out', kind: 'EXPENSE', name: 'Chi khác', color: '#8796aa', icon: 'tag' },
  { template_key: 'salary', kind: 'INCOME', name: 'Lương', color: '#51bd91', icon: 'briefcase' },
  { template_key: 'work', kind: 'INCOME', name: 'Việc thêm', color: '#63b8bf', icon: 'laptop' },
  { template_key: 'gift', kind: 'INCOME', name: 'Quà tặng', color: '#e5ae4e', icon: 'gift' },
  { template_key: 'misc-in', kind: 'INCOME', name: 'Thu khác', color: '#7ea4ca', icon: 'tag' },
] as const;

function moneyError(error: { code?: string; message: string }) {
  if (['42P01', '42703', '42883', 'PGRST202', 'PGRST204', 'PGRST205'].includes(error.code ?? '')) return new Error('Hãy cập nhật Supabase theo hướng dẫn trong db/17-money-accounts.md.');
  if (error.code === '23505') return new Error('Tên danh mục này đã có trong nhóm Thu hoặc Chi đã chọn.');
  if (error.code === '23503') return new Error('Tài khoản hoặc danh mục không còn phù hợp. Hãy kiểm tra các giao dịch và khoản nợ đang liên kết.');
  return new Error(error.message);
}

export async function getMoneyCategories(userId: string): Promise<MoneyCategory[]> {
  const supabase = createClient();
  const read = () => supabase.from('money_categories').select('id,name,kind,color,icon,is_archived').eq('user_id', userId).order('created_at').order('id');
  const first = await read();
  if (first.error) throw moneyError(first.error);
  if (first.data.length) return first.data as MoneyCategory[];

  const { error } = await supabase.from('money_categories').upsert(
    STARTERS.map((category) => ({ ...category, user_id: userId })) as never,
    { onConflict: 'user_id,template_key', ignoreDuplicates: true },
  );
  if (error) throw moneyError(error);
  const next = await read();
  if (next.error) throw moneyError(next.error);
  return next.data as MoneyCategory[];
}

export async function getMoneyAccounts(): Promise<MoneyAccount[]> {
  const { data, error } = await createClient().rpc('money_account_overview');
  if (error) throw moneyError(error);
  return data as MoneyAccount[];
}

export async function saveMoneyAccount(userId: string, draft: MoneyAccountDraft, id?: string) {
  const table = createClient().from('money_accounts');
  const write = id ? table.update(draft as never).eq('id', id).eq('user_id', userId)
    : table.insert({ ...draft, user_id: userId } as never);
  const { data, error } = await write.select('id').single();
  if (error) throw moneyError(error);
  return data as { id: string };
}

export async function getMoneyActivity(userId: string, month: string) {
  const supabase = createClient();
  const { first, last } = moneyMonth(month);

  async function readMonth<T>(table: 'money_entries' | 'money_transfers', columns: string): Promise<T[]> {
    const rows: T[] = [];
    const pageSize = 500;
    while (true) {
      const query = supabase.from(table).select(columns)
        .eq('user_id', userId).gte('entry_date', first).lte('entry_date', last)
        .order('entry_date', { ascending: false });
      if (table === 'money_entries') query.order('created_at', { ascending: false });
      const { data, error } = await query.order('id', { ascending: false }).range(rows.length, rows.length + pageSize - 1);
      if (error) throw moneyError(error);
      rows.push(...data as unknown as T[]);
      if (data.length < pageSize) return rows;
    }
  }

  const [entries, transfers] = await Promise.all([
    readMonth<Omit<AccountMoneyEntry, 'is_debt_payment'> & { payment: { entry_id: string } | { entry_id: string }[] | null }>('money_entries',
      'id,amount,kind,category_id,account_id,entry_date,note,payment:money_debt_payments(entry_id)'),
    readMonth<MoneyTransfer>('money_transfers', 'id,from_account_id,to_account_id,amount,entry_date,note'),
  ]);
  return { entries: entries.map(({ payment, ...entry }) => ({ ...entry, is_debt_payment: Array.isArray(payment) ? payment.length > 0 : !!payment })), transfers };
}

export async function saveMoneyTransfer(userId: string, draft: MoneyTransferDraft, id: string) {
  // Reuse the same ID if the client retries after a lost response.
  const table = createClient().from('money_transfers');
  const { error } = await table.upsert({ ...draft, id, user_id: userId } as never).select('id').single();
  if (error) throw moneyError(error);
}

export async function deleteMoneyTransfer(userId: string, id: string) {
  const { error } = await createClient().from('money_transfers').delete().eq('id', id).eq('user_id', userId).select('id').single();
  if (error) throw moneyError(error);
}

export async function saveMoneyEntry(userId: string, draft: MoneyEntryDraft, id: string) {
  const { error } = await createClient().from('money_entries')
    .upsert({ ...draft, id, user_id: userId } as never).select('id').single();
  if (error) throw moneyError(error);
}

export async function deleteMoneyEntry(userId: string, id: string) {
  const { error } = await createClient().from('money_entries').delete().eq('id', id).eq('user_id', userId).select('id').single();
  if (error) throw moneyError(error);
}

export async function saveMoneyCategory(userId: string, draft: MoneyCategoryDraft | Pick<MoneyCategory, 'is_archived'>, id?: string) {
  const table = createClient().from('money_categories');
  const write = id ? table.update(draft as never).eq('id', id).eq('user_id', userId) : table.insert({ ...draft, user_id: userId } as never);
  const { data, error } = await write.select('id,name,kind,color,icon,is_archived').single();
  if (error) throw moneyError(error);
  return data as MoneyCategory;
}
