export interface FinancialPlanSettings {
  target_on: string;
  monthly_debt_budget: number | null;
}

export interface MoneyFund {
  id: string;
  name: string;
}

export interface FundAllocation {
  entry_id: string;
  fund_id: string;
  amount: number;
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

export interface DebtPayment {
  entry_id: string;
  debt_id: string;
  due_on: string;
  paid_on: string;
  principal: number;
  charge: number;
}

export interface FinancialPlanSnapshot {
  settings: FinancialPlanSettings | null;
  funds: MoneyFund[];
  allocations: FundAllocation[];
  debts: MoneyDebt[];
  payments: DebtPayment[];
}
