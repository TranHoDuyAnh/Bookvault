export interface FinancialPlanSettings {
  target_on: string;
  monthly_debt_budget: number | null;
}

export interface MoneyDebtDraft {
  name: string;
  opening_principal: number;
  balance_on: string;
  first_due_on: string;
  minimum_payment: number;
  planned_payment: number;
  estimated_charge: number | null;
}

export interface MoneyDebt extends MoneyDebtDraft {
  id: string;
}

export interface AccountMoneyDebt extends MoneyDebt {
  auto_account_id: string | null;
  next_auto_due_on: string | null;
}

export interface DebtPayment {
  entry_id: string;
  debt_id: string;
  due_on: string;
  paid_on: string;
  principal: number;
  charge: number;
}

export interface FinancialPlanSnapshot {
  settings: Pick<FinancialPlanSettings, 'target_on'> | null;
  debts: AccountMoneyDebt[];
  payments: (DebtPayment & { automatic: boolean })[];
}
