import type { Bill } from "../types/bill";
import type { SimpleTransaction } from "../types/simpleTransaction";
import { billForMonth } from "./recurring";

/** A charge may differ from the expected amount by this much and still count (price changes, tax). */
export const AMOUNT_TOLERANCE = 0.1;

export type BillStatus = "paid" | "partly-paid" | "manual" | "upcoming" | "missing" | "not-due" | "paused";

export interface BillMonth {
  bill: Bill;
  isDue: boolean;
  dueDate: string | null;
  /** Expected total this month (weekly: amount × occurrences). */
  expected: number;
  /** Charges expected this month (weekly: 4–5). */
  occurrences: number;
  /** Imported transactions matched to this bill, oldest first. */
  matches: SimpleTransaction[];
  paidTotal: number;
  status: BillStatus;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Whether a transaction looks like a charge of this bill (ignoring dates). */
export const transactionFitsBill = (bill: Bill, t: SimpleTransaction): boolean => {
  if (t.type === "income") return false;
  const keyword = norm(bill.keyword || bill.name);
  const byText = keyword.length >= 2 && norm(`${t.description} ${t.subCategory}`).includes(keyword);
  const byCategory =
    !!bill.category &&
    t.category === bill.category &&
    (!bill.subCategory || t.subCategory === bill.subCategory);
  if (!byText && !byCategory) return false;
  if (bill.amount <= 0) return true;
  return Math.abs(t.amount - bill.amount) <= bill.amount * AMOUNT_TOLERANCE;
};

/**
 * Check every bill against a month's transactions. Each transaction pays at most one bill
 * (bills earlier in the list get first pick), so two similar bills don't both claim one charge.
 */
export const billsForMonth = (bills: Bill[], txs: SimpleTransaction[], month: string, today: string): BillMonth[] => {
  const monthTxs = txs.filter((t) => t.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
  const used = new Set<string>();

  return bills.map((bill) => {
    const isPaused = bill.isActive === false;
    const schedule = billForMonth(bill, month);
    const isDue = schedule.isDue && !isPaused;
    const matches: SimpleTransaction[] = [];
    if (isDue) {
      for (const t of monthTxs) {
        if (matches.length >= schedule.occurrences) break;
        if (!used.has(t.id) && transactionFitsBill(bill, t)) {
          matches.push(t);
          used.add(t.id);
        }
      }
    }
    const paidTotal = matches.reduce((s, t) => s + t.amount, 0);
    const manual = (bill.manuallyPaid ?? []).includes(month);

    let status: BillStatus;
    if (isPaused) status = "paused";
    else if (!schedule.isDue) status = "not-due";
    else if (matches.length >= schedule.occurrences) status = "paid";
    else if (manual) status = "manual";
    else if (matches.length > 0) status = "partly-paid";
    // Not found yet: still to come if the due date hasn't passed, else missing.
    else status = schedule.dueDate && schedule.dueDate >= today ? "upcoming" : "missing";

    return {
      bill,
      isDue,
      dueDate: schedule.dueDate,
      expected: schedule.amount,
      occurrences: schedule.occurrences,
      matches,
      paidTotal,
      status,
    };
  });
};
