import { createClient } from '@/lib/supabase/client';
import { moneyMonth } from '@/lib/money';
import type { MoneyCategory, MoneyCategoryDraft, MoneyEntry, MoneyEntryDraft } from '@/types/money';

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

function missingBudgetFund(error: { code?: string; message: string }) {
  return (error.code === '42703' || error.code === 'PGRST204') && error.message.includes('budget_fund');
}

function moneyError(error: { code?: string; message: string }) {
  if (missingBudgetFund(error)) return new Error('Hãy chạy db/21-personal-budget.sql trên Supabase để gắn quỹ ngân sách.');
  if (error.code === '42P01' || error.code === 'PGRST205') return new Error('Để bật sổ thu chi, hãy chạy SQL trong db/12-money.md trên Supabase.');
  if (error.code === '23505') return new Error('Tên danh mục này đã có trong nhóm Thu hoặc Chi đã chọn.');
  if (error.code === '23502' && error.message.includes('account_id')) return new Error('Hãy chạy db/16-money-cleanup.sql trên Supabase để ghi giao dịch trong sổ thu chi.');
  if (error.code === '23503') return new Error('Danh mục không còn phù hợp. Hãy chọn lại danh mục.');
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

export async function getMoneyBalance(userId: string, today: string): Promise<bigint> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('money_balance', { p_as_of: today });
  if (!error) return BigInt(data as string);
  if (error.code !== 'PGRST202' && error.code !== '42883') throw moneyError(error);

  // Existing databases can still show the balance before the aggregate RPC is installed.
  const pageSize = 500;
  let balance = BigInt(0);
  for (let offset = 0; ; offset += pageSize) {
    const { data: entries, error: readError } = await supabase.from('money_entries').select('amount,kind')
      .eq('user_id', userId).lte('entry_date', today)
      .order('entry_date', { ascending: false }).order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (readError) throw moneyError(readError);
    for (const { amount, kind } of entries as Pick<MoneyEntry, 'amount' | 'kind'>[]) {
      balance += kind === 'INCOME' ? BigInt(amount) : -BigInt(amount);
    }
    if (entries.length < pageSize) return balance;
  }
}

export async function getMoneyEntries(userId: string, month: string): Promise<MoneyEntry[]> {
  const { first, last } = moneyMonth(month);
  const supabase = createClient();
  const entries: MoneyEntry[] = [];
  const pageSize = 500;
  const ledgerColumns = 'id,amount,kind,category_id,entry_date,note';
  let columns = `${ledgerColumns},budget_fund`;
  const read = () => supabase.from('money_entries').select(columns)
    .eq('user_id', userId).gte('entry_date', first).lte('entry_date', last)
    .order('entry_date', { ascending: false }).order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(entries.length, entries.length + pageSize - 1);

  while (true) {
    let result = await read();
    // An existing ledger can still be used while the budget schema is being installed.
    if (result.error && columns !== ledgerColumns && missingBudgetFund(result.error)) {
      columns = ledgerColumns;
      result = await read();
    }
    if (result.error) throw moneyError(result.error);
    const page = result.data as unknown as MoneyEntry[];
    entries.push(...page);
    if (page.length < pageSize) return entries;
  }
}

export async function saveMoneyEntry(userId: string, draft: MoneyEntryDraft, id?: string) {
  const table = createClient().from('money_entries');
  const write = id ? table.update(draft as never).eq('id', id).eq('user_id', userId) : table.insert({ ...draft, user_id: userId } as never);
  const { error } = await write.select('id').single();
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
