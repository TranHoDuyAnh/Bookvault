export type CashKind = 'INCOME' | 'EXPENSE';
export type BudgetPeriod = 'DAY' | 'WEEK' | 'MONTH';
export type ScheduleCadence = 'WEEK' | 'MONTH' | 'YEAR';

export interface CashSettings {
  opening_on: string;
  opening_amount: number;
}

export interface SpendingLimitDraft {
  period: BudgetPeriod;
  category_id: string | null;
  amount: number;
}

export interface SpendingLimit extends SpendingLimitDraft {
  id: string;
  start_on: string;
  end_on: string;
  spent: string;
}

export interface ScheduleRuleDraft {
  name: string;
  kind: CashKind;
  category_id: string;
  amount: number;
  cadence: ScheduleCadence;
  start_on: string;
  end_on: string | null;
}

export interface ScheduleRule extends ScheduleRuleDraft {
  id: string;
}

export interface ScheduleEvent {
  rule_id: string;
  due_on: string;
  status: 'LINKED' | 'SKIPPED';
  entry_id: string | null;
  entry_date: string | null;
  amount: number | null;
}

export interface CashLedgerDay {
  entry_date: string;
  income: string;
  expense: string;
}

export interface FinancialCashSnapshot {
  today: string;
  settings: CashSettings | null;
  opening_today: string | null;
  daily: CashLedgerDay[];
  budgets: SpendingLimit[];
  rules: ScheduleRule[];
  events: ScheduleEvent[];
}
