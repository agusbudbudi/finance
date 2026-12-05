import type { SimpleBudgetItem } from "../types/simpleBudget";
import type { SimpleTransaction } from "../types/simpleTransaction";
import { isNotCounted } from "./simpleFlows";

/** Label for a budget without a sub category (covers the whole category). */
export const ALL_SUB_CATEGORIES = "All sub categories";

const isExpense = (t: Pick<SimpleTransaction, "type">) => (t.type || "expense") === "expense";

/**
 * Whether a transaction counts against a budget.
 * - With a sub category: that exact category › sub category.
 * - Without one: every sub category in the category, except transfers / Switching Out,
 *   which aren't spending.
 */
export const budgetCovers = (b: Pick<SimpleBudgetItem, "category" | "subCategory">, t: SimpleTransaction): boolean =>
  isExpense(t) && t.category === b.category && (b.subCategory ? t.subCategory === b.subCategory : !isNotCounted(t));

/** Transactions in a month that count against a budget. */
export const budgetTransactions = (b: SimpleBudgetItem, txs: SimpleTransaction[], month: string) =>
  txs.filter((t) => t.date.startsWith(month) && budgetCovers(b, t));

/**
 * Total spent across all budgets in a month, counting each transaction once even when it matches
 * two budgets (e.g. "Food & Beverage" and "Food & Beverage › Kopi").
 */
export const spentAcrossBudgets = (budgets: SimpleBudgetItem[], txs: SimpleTransaction[], month: string) =>
  txs
    .filter((t) => t.date.startsWith(month) && budgets.some((b) => budgetCovers(b, t)))
    .reduce((s, t) => s + t.amount, 0);
