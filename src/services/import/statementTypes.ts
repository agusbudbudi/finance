/**
 * Shape every bank statement parser returns, so the import UI (preview, duplicate detection,
 * category suggestions, balance checks) works the same for all banks.
 */

export type StatementBank = "Jago" | "BCA" | "BCA Card" | "SeaBank" | "Blu";

export type StatementRowKind = "internal" | "expense" | "income";

export interface StatementRow {
  /** Stable id used to skip rows that were already imported. */
  externalId?: string;
  date: string; // yyyy-MM-dd
  time?: string; // HH:mm when the statement has it
  /** Pocket / account section the row belongs to. */
  pocket: string;
  /** Bank's transaction type, e.g. "QRIS Payment", "TRANSAKSI DEBIT". */
  type: string;
  /** Best guess at the merchant or counterparty. */
  counterparty: string;
  sourceDetail: string[];
  notes: string;
  amount: number; // signed rupiah: negative = money out
  balance: number | null;
  kind: StatementRowKind;
  knownType: boolean;
  /**
   * Credit card statements only: a credit on the card (kind "income"). A payment is recorded from the
   * bank side, so credits are shown but never imported (importing them would count them twice).
   */
  cardCredit?: "payment" | "refund";
}

export interface StatementPocket {
  name: string;
  previous: number | null;
  closing: number | null;
  rows: StatementRow[];
}

export interface StatementCheck {
  ok: boolean;
  label: string;
  detail?: string;
}

export interface ParsedStatement {
  bank: StatementBank;
  month: string | null; // YYYY-MM
  pockets: StatementPocket[];
  rows: StatementRow[];
  openingBalance: number;
  closingBalance: number;
  checks: StatementCheck[];
  /** Structure-only summary for bug reports, no amounts, names or notes. */
  debug: Record<string, unknown>;
}
