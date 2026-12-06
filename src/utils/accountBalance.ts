import { format } from "date-fns";
import type { Account } from "../types/account";
import type { SimpleTransaction } from "../types/simpleTransaction";
import type { StatementBalance } from "../stores/useStatementStore";

/**
 * Account balances for Simple mode, derived instead of stored.
 *
 * A balance is never typed in and then nudged up and down. It starts from an anchor and rolls
 * forward with the Simple mode transactions after it:
 * 1. the bank e-statement for that month (its opening balance), else
 * 2. the latest earlier statement's closing balance, else
 * 3. a starting balance set on the account (for cash and e-wallets, which have no statements).
 * Reconciling a month compares the balance this gives with the statement's closing balance.
 */

const norm = (s: string) => s.trim().toLowerCase();

/** Names that aren't an account: where income comes from, or nothing set. */
const NOT_AN_ACCOUNT = new Set(["", "outside"]);

/**
 * The account a bank name on a transaction or statement means: an account named exactly that,
 * else the first account at that bank.
 */
export const resolveAccount = (accounts: Account[], name?: string): Account | undefined => {
  const n = norm(name ?? "");
  if (NOT_AN_ACCOUNT.has(n)) return undefined;
  return accounts.find((a) => norm(a.name) === n) ?? accounts.find((a) => norm(a.bank) === n);
};

/** How a transaction moves money in or out of accounts, by bank name. */
export const transactionFlows = (t: SimpleTransaction): { name: string; delta: number }[] => {
  if (t.type === "income") {
    const flows: { name: string; delta: number }[] = t.toBank ? [{ name: t.toBank, delta: t.amount }] : [];
    // Incoming own-account transfer: credit the destination account only.
    // The source account is already debited by the corresponding expense side
    // (same amount, same day, category Account Transfer). Subtracting fromBank
    // here too would double-count the money out when both transfer sides exist,
    // making the source account balance unreconciled.
    return flows;
  }
  if (t.fromCC) return []; // a card charge leaves the bank accounts alone until the bill is paid
  const flows = [{ name: t.fromBank, delta: -t.amount }];
  if (t.toBank) flows.push({ name: t.toBank, delta: t.amount }); // moved to another own account
  return flows;
};

/** Bank names used by transactions that match no account, with how often. */
export const unmatchedBankNames = (accounts: Account[], txs: SimpleTransaction[]) => {
  const counts = new Map<string, number>();
  for (const t of txs)
    for (const f of transactionFlows(t))
      if (!NOT_AN_ACCOUNT.has(norm(f.name)) && !resolveAccount(accounts, f.name))
        counts.set(f.name, (counts.get(f.name) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
};

const monthOf = (date: string) => date.slice(0, 7);

/** Money in and out of one account from transactions dated in months [from, to). */
const flowsBetween = (account: Account, accounts: Account[], txs: SimpleTransaction[], from: string, to: string) => {
  let moneyIn = 0;
  let moneyOut = 0;
  let inCount = 0;
  let outCount = 0;
  for (const t of txs) {
    const m = monthOf(t.date);
    if (m < from || m >= to) continue;
    for (const f of transactionFlows(t)) {
      if (resolveAccount(accounts, f.name)?.id !== account.id) continue;
      if (f.delta >= 0) {
        moneyIn += f.delta;
        inCount++;
      } else {
        moneyOut -= f.delta;
        outCount++;
      }
    }
  }
  return { moneyIn, moneyOut, inCount, outCount };
};

const nextMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

export type ReconcileStatus = "reconciled" | "off" | "no-statement" | "no-anchor";

export interface AccountMonth {
  /** Balance at the start of the month, or null when nothing anchors it yet. */
  opening: number | null;
  openingFrom: "statement" | "earlier-statement" | "starting-balance" | null;
  moneyIn: number;
  moneyOut: number;
  inCount: number;
  outCount: number;
  /** opening + in − out */
  closing: number | null;
  /** This month's e-statement, when imported. */
  statement?: StatementBalance;
  /** statement closing − computed closing (0 = reconciled). */
  difference: number | null;
  status: ReconcileStatus;
}

/** Rupiah amounts closer than this count as equal (statements carry sen). */
const TOLERANCE = 1;

export const statementsFor = (account: Account, accounts: Account[], statements: StatementBalance[]) =>
  statements.filter((s) => resolveAccount(accounts, s.bank)?.id === account.id);

/** One account's balance and reconciliation for a month (YYYY-MM). */
export const accountMonth = (
  account: Account,
  month: string,
  accounts: Account[],
  txs: SimpleTransaction[],
  statements: StatementBalance[],
): AccountMonth => {
  const own = statementsFor(account, accounts, statements);
  const statement = own.find((s) => s.month === month);
  const flows = flowsBetween(account, accounts, txs, month, nextMonth(month));

  let opening: number | null = null;
  let openingFrom: AccountMonth["openingFrom"] = null;
  if (statement) {
    opening = statement.openingBalance;
    openingFrom = "statement";
  } else {
    // Latest anchor before this month: an earlier statement's closing (valid from the month
    // after it) or the starting balance (valid from its month). The later one wins.
    const earlier = own.filter((s) => s.month < month).sort((a, b) => a.month.localeCompare(b.month)).pop();
    const anchors: { from: string; balance: number; kind: "earlier-statement" | "starting-balance" }[] = [];
    if (earlier) anchors.push({ from: nextMonth(earlier.month), balance: earlier.closingBalance, kind: "earlier-statement" });
    if (account.startingMonth && account.startingMonth <= month)
      anchors.push({ from: account.startingMonth, balance: account.startingBalance ?? 0, kind: "starting-balance" });
    const anchor = anchors.sort((a, b) => a.from.localeCompare(b.from)).pop();
    if (anchor) {
      const between = flowsBetween(account, accounts, txs, anchor.from, month);
      opening = anchor.balance + between.moneyIn - between.moneyOut;
      openingFrom = anchor.kind;
    }
  }

  const closing = opening === null ? null : opening + flows.moneyIn - flows.moneyOut;
  const difference = statement && closing !== null ? statement.closingBalance - closing : null;
  const status: ReconcileStatus =
    opening === null
      ? "no-anchor"
      : !statement
        ? "no-statement"
        : Math.abs(difference ?? 0) < TOLERANCE
          ? "reconciled"
          : "off";

  return { opening, openingFrom, ...flows, closing, statement, difference, status };
};

/** Balance today: the current month's computed closing (null when nothing anchors it). */
export const currentBalance = (
  account: Account,
  accounts: Account[],
  txs: SimpleTransaction[],
  statements: StatementBalance[],
  today = new Date(),
) => accountMonth(account, format(today, "yyyy-MM"), accounts, txs, statements).closing;
