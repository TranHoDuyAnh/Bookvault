export type MoneyKind = 'INCOME' | 'EXPENSE';

export type MoneyAccountKind = 'DAILY' | 'DEBT' | 'SAVINGS';

export interface MoneyAccount {
  id: string;
  name: string;
  kind: MoneyAccountKind;
  opening_amount: string;
  is_default: boolean;
  balance: string;
}

export type MoneyAccountDraft = Pick<MoneyAccount, 'name' | 'kind' | 'opening_amount'>;

export interface MoneyTransfer {
  id: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
  entry_date: string;
  note: string | null;
}

export type MoneyTransferDraft = Omit<MoneyTransfer, 'id'>;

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
}

export interface AccountMoneyEntry extends MoneyEntry {
  account_id: string;
  is_debt_payment: boolean;
}

export type MoneyEntryDraft = Omit<AccountMoneyEntry, 'id' | 'is_debt_payment'>;
export type MoneyCategoryDraft = Pick<MoneyCategory, 'name' | 'kind' | 'color' | 'icon'>;
