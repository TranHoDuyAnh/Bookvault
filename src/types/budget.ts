export const BUDGET_FUNDS = [
  { id: 'DEBT', name: 'Trả nợ', amountField: 'debt_amount', checkLabel: 'Chuyển vào quỹ trả nợ' },
  { id: 'LIVING', name: 'Sinh hoạt', amountField: 'living_amount', checkLabel: 'Phân bổ cho sinh hoạt' },
  { id: 'RESERVE', name: 'Dự phòng', amountField: 'reserve_amount', checkLabel: 'Phân bổ cho dự phòng' },
  { id: 'SAVINGS', name: 'Tiết kiệm', amountField: 'savings_amount', checkLabel: 'Chuyển vào tiết kiệm' },
] as const;

export type BudgetFund = typeof BUDGET_FUNDS[number]['id'];
export type BudgetCheck = 'SALARY' | BudgetFund;

export interface BudgetAmounts {
  expected_salary: number;
  actual_salary: number | null;
  debt_amount: number;
  living_amount: number;
  reserve_amount: number;
  savings_amount: number;
}

export interface BudgetPlan extends BudgetAmounts {
  checked: BudgetCheck[];
  savings_transfer: number;
}

export interface BudgetSnapshot {
  plan: BudgetPlan | null;
  spent: Partial<Record<BudgetFund, string>>;
  living_weeks: string[];
}
