/**
 * Which Simple Mode transactions are money moving around rather than real spending or income.
 *
 * - Sub category "Switching Out" / "Switching In" in any category (savings, reimbursements).
 * - Expense category "Account Transfer": moving money between own accounts, saving, lending
 *   money out, paying off debt principal.
 * - Income category "Account Transfer": the receiving side of a move between own accounts.
 * - Income category "Loan": a loan being repaid to you, or money you borrowed.
 *
 * These are left out of spending / income totals everywhere (overviews, Summary, Budget %).
 */
export const CARD_PAYMENT_CATEGORY = "Account Transfer";
export const CARD_PAYMENT_SUB = "Bayar Kartu Kredit";

/** A credit card bill paid from a bank or wallet (settles a card statement). */
export const isCardBillPayment = (t: FlowTx & { fromCC?: boolean }): boolean =>
  !isIncomeTx(t) && !t.fromCC && t.category === CARD_PAYMENT_CATEGORY && t.subCategory === CARD_PAYMENT_SUB;

export const SWITCHING_OUT = "Switching Out";
export const SWITCHING_IN = "Switching In";

const NON_SPENDING_CATEGORIES = new Set(["Account Transfer"]);
const NON_INCOME_CATEGORIES = new Set(["Account Transfer", "Loan"]);

interface FlowTx {
  type?: string;
  category?: string;
  subCategory?: string;
}

const isIncomeTx = (t: FlowTx) => t.type === "income";

/** True when the transaction is a transfer, loan or reimbursement, not spending / income. */
export const isNotCounted = (t: FlowTx): boolean =>
  isIncomeTx(t)
    ? t.subCategory === SWITCHING_IN || NON_INCOME_CATEGORIES.has(t.category ?? "")
    : t.subCategory === SWITCHING_OUT || NON_SPENDING_CATEGORIES.has(t.category ?? "");

/** Short reason shown on a transaction that isn't counted. */
export const notCountedLabel = (t: FlowTx): string => {
  if (isIncomeTx(t)) {
    if (t.category === "Account Transfer") return "Account transfer — not counted as income.";
    return t.category === "Loan" ? "Loan — not counted as income." : "Switching In — not counted as income.";
  }
  return NON_SPENDING_CATEGORIES.has(t.category ?? "")
    ? "Account transfer — not counted as spending."
    : "Switching Out — not counted as spending.";
};
