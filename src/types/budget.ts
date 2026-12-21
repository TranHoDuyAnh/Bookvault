export interface BudgetFund {
  id: string;
  name: string;
  archived_at?: string | null;
}

export interface BudgetAmounts {
  expected_salary: number;
  actual_salary: number | null;
  allocations: Record<string, number>;
}

export interface BudgetPlan extends BudgetAmounts {
  checked: string[];
  savings_transfer: number;
}

export interface BudgetSnapshot {
  plan: BudgetPlan | null;
  spent: Partial<Record<string, string>>;
}

export interface BudgetWeekItem {
  id: string;
  name: string;
  category_id: string | null;
  available: boolean;
  is_meals: boolean;
  limit: number;
  spent: string;
}

export interface BudgetWeekSnapshot {
  revision: string | null;
  categories: { id: string; name: string }[];
  items: BudgetWeekItem[];
  reserve_limit: number | null;
  reserve_spent: string;
  unassigned: string;
  cycles: Partial<Record<string, { living: string; reserve: string }>>;
  other_funds: (BudgetFund & { spent: string })[];
}

export type BudgetWeekView = { hidden: true } | (BudgetWeekSnapshot & { hidden: false });

export interface BudgetWeekLimits {
  revision: string | null;
  limits: Record<string, number>;
  reserve: number | null;
}
