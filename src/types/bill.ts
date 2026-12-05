import type { RecurringFrequency } from "./recurring";

/**
 * A bill you expect every month, week or year (Simple mode). It never creates a transaction:
 * each month it's checked off against the transactions imported from statements.
 */
export interface Bill {
  id: string;
  name: string;
  /** Expected amount per charge; 0 = any amount. */
  amount: number;
  frequency: RecurringFrequency;
  dueDay: number; // 1–31 (monthly, yearly)
  dueWeekday?: number; // weekly: 0 = Sunday … 6 = Saturday
  dueMonth?: number; // yearly: 1–12
  /** Words to look for in a transaction's description (default: the bill's name). */
  keyword: string;
  /** Optional: also match transactions filed under this category › sub category. */
  category?: string;
  subCategory?: string;
  /** Where it's usually paid from (a bank or card name), for display only. */
  paidWith?: string;
  /** Whether the bill is active (default true). Paused bills are excluded from totals and alerts. */
  isActive?: boolean;
  /** Months (YYYY-MM) marked paid by hand, e.g. paid in cash or outside any statement. */
  manuallyPaid?: string[];
  note?: string;
  createdAt: string;
}

export interface BillStore {
  bills: Bill[];
  addBill: (bill: Bill) => Promise<void>;
  updateBill: (id: string, updates: Partial<Bill>) => Promise<void>;
  deleteBill: (id: string) => Promise<void>;
  /** Mark or unmark a month as paid by hand. */
  setManuallyPaid: (id: string, month: string, paid: boolean) => Promise<void>;
}
