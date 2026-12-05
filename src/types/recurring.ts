export type RecurringFrequency = "monthly" | "yearly" | "weekly";

export interface RecurringTransaction {
  id: string;
  name: string;
  amount: number;
  category: string;
  frequency: RecurringFrequency;
  dueDay: number; // 1-31 (monthly, yearly)
  /** Weekly bills: day of week, 0 = Sunday … 6 = Saturday. */
  dueWeekday?: number;
  /** Yearly bills: month it falls due, 1–12. */
  dueMonth?: number;
  accountId: string;
  accountType: "bank" | "credit_card";
  isActive: boolean;
  month: string; // YYYY-MM
  lastPosted?: string; // YYYY-MM
  /** Id of the expense created by the last post, so deleting that expense can un-post the bill. */
  postedExpenseId?: string;
  note?: string;
}

export interface RecurringStore {
  subscriptions: RecurringTransaction[];
  addSubscription: (sub: RecurringTransaction) => Promise<void>;
  updateSubscription: (
    id: string,
    updates: Partial<RecurringTransaction>,
  ) => Promise<void>;
  deleteSubscription: (id: string) => Promise<void>;
  postTransaction: (id: string, month: string) => Promise<void>;
  duplicateFromMonth: (sourceMonth: string, targetMonth: string) => Promise<void>;
}
