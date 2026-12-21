import type { BudgetFund } from './budget.ts';

export type MoneyKind = 'INCOME' | 'EXPENSE';

export interface MoneyCategory {
  id: string;
  name: string;
  kind: MoneyKind;
  color: string;
  icon: string;
  is_archived: boolean;
}

export interface MoneyEntry {
  id: string;
  amount: number;
  kind: MoneyKind;
  category_id: string;
  entry_date: string;
  note: string | null;
  budget_fund?: BudgetFund | null;
}

export type MoneyEntryDraft = Omit<MoneyEntry, 'id'>;
export type MoneyCategoryDraft = Pick<MoneyCategory, 'name' | 'kind' | 'color' | 'icon'>;
