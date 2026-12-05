export type ExpenseCategory =
  | "Food & Drink"
  | "Transportation"
  | "Shopping"
  | "Utilities"
  | "Entertainment"
  | "Health"
  | "Investment"
  | "Other"
  | "family_support"
  | "daily_spending"
  | "savings"
  | "emergency_fund"
  | "ovo_topup"
  | "credit_card_buffer"
  | "deposito"
  | "lifestyle_buffer";

export interface Expense {
  id: string;
  date: string;
  amount: number;
  category: ExpenseCategory;
  accountId: string; // Linked to Account ID or Credit Card ID
  accountType: "bank" | "credit_card";
  note: string;
  type?: "manual" | "allocation";
  createdAt: string;
}

export interface ExpenseStore {
  expenses: Expense[];
  addExpense: (expense: Expense) => Promise<void>;
  updateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
  /**
   * Edit a manual expense and keep balances right: the old amount is refunded (bank) or removed
   * from the card's current cycle, then the new amount is applied. Throws "billed" when the old
   * card charge is already on a statement.
   */
  editExpense: (
    id: string,
    next: Pick<Expense, "date" | "amount" | "category" | "accountId" | "accountType" | "note">,
  ) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  getExpensesByMonth: (month: string) => Expense[];
}
