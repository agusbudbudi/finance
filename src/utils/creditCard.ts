import { addDays, addMonths, format, parseISO } from "date-fns";
import { CreditCard, CreditCardStatement } from "../types/creditCard";
import { dueDateFor } from "./recurring";

const norm = (s: string) => s.trim().toLowerCase();

/**
 * The card a Simple mode card name refers to. Simple mode names come from simple-mode-config.json
 * (e.g. "BCA CC"), not from the card profile, so match by card name first, then by bank
 * ("BCA CC" → bank "BCA"). With a single card set up, any card name means that card.
 */
export const resolveCard = (cards: CreditCard[], name?: string): CreditCard | undefined => {
  if (cards.length === 0) return undefined;
  const n = norm(name ?? "");
  if (n) {
    const exact = cards.find((c) => norm(c.cardName) === n);
    if (exact) return exact;
    const byBank = cards.filter((c) => {
      const bank = norm(c.bank || "");
      return bank !== "" && (n === bank || n.startsWith(`${bank} `));
    });
    if (byBank.length === 1) return byBank[0];
  }
  return cards.length === 1 ? cards[0] : undefined;
};

/**
 * Date (yyyy-MM-dd) the current cycle started after: the latest statement's date, or, before the
 * first statement, the most recent statement day that has come.
 */
export const currentCycleStart = (card: CreditCard): string => {
  const dates = card.statements.map((s) => s.statementDate.slice(0, 10)).sort();
  if (dates.length > 0) return dates[dates.length - 1];
  const today = new Date();
  const thisMonths = dueDateFor(format(today, "yyyy-MM"), card.billingCycle.statementDate);
  return thisMonths <= format(today, "yyyy-MM-dd")
    ? thisMonths
    : dueDateFor(format(addMonths(today, -1), "yyyy-MM"), card.billingCycle.statementDate);
};

export interface CardUsage {
  /** Charges in the open cycle, not billed yet. */
  cycleSpent: number;
  /** Statements already billed but not paid. They still take up the limit. */
  billedUnpaid: number;
  /** What the card owes: cycleSpent + billedUnpaid. */
  outstanding: number;
  /** Limit left to spend: limit minus outstanding, never below 0. */
  available: number;
  /** outstanding / limit, 0 to 1+ (0 when there is no limit). */
  utilization: number;
}

/**
 * How much of the limit a card is using. Closing a cycle moves charges into a statement, but the
 * bank only frees that limit once the statement is paid, so unpaid statements count as used.
 */
export const cardUsage = (card: Pick<CreditCard, "creditLimit" | "statements" | "currentMonth">): CardUsage => {
  const cycleSpent = card.currentMonth?.spent ?? 0;
  const billedUnpaid = (card.statements ?? []).filter((s) => !s.isPaid).reduce((t, s) => t + s.totalSpent, 0);
  const outstanding = cycleSpent + billedUnpaid;
  return {
    cycleSpent,
    billedUnpaid,
    outstanding,
    available: Math.max(0, card.creditLimit - outstanding),
    utilization: card.creditLimit > 0 ? outstanding / card.creditLimit : 0,
  };
};

/** The card's stored limit figures, recomputed from `cardUsage` so they never lag behind statements. */
export const withUsage = (card: CreditCard): CreditCard => {
  const u = cardUsage(card);
  return { ...card, currentMonth: { ...card.currentMonth, availableCredit: u.available, utilizationRate: u.utilization } };
};

export interface BillingPeriod {
  start: string; // yyyy-MM-dd, first day of the period
  end: string; // yyyy-MM-dd, statement day (last day of the period)
}

const ymd = (d: Date) => format(d, "yyyy-MM-dd");

/** Billing period that ends on the statement day of `month` (yyyy-MM): the day after last month's statement day, to this month's. */
export const periodForMonth = (statementDay: number, month: string): BillingPeriod => {
  const end = dueDateFor(month, statementDay);
  const prevEnd = dueDateFor(format(addMonths(parseISO(`${month}-01`), -1), "yyyy-MM"), statementDay);
  return { start: ymd(addDays(parseISO(prevEnd), 1)), end };
};

/** Billing period an existing statement covers: from the day after the statement before it (or a month back) to its own date. */
export const periodOfStatement = (card: Pick<CreditCard, "statements" | "billingCycle">, statement: Pick<CreditCardStatement, "statementDate">): BillingPeriod => {
  const end = statement.statementDate.slice(0, 10);
  const before = card.statements
    .map((s) => s.statementDate.slice(0, 10))
    .filter((d) => d < end)
    .sort()
    .pop();
  const start = before
    ? ymd(addDays(parseISO(before), 1))
    : ymd(addDays(parseISO(dueDateFor(format(addMonths(parseISO(end), -1), "yyyy-MM"), card.billingCycle.statementDate)), 1));
  return { start, end };
};

/** The open cycle: the day after the latest statement day that has passed, to the next statement day. */
export const currentPeriod = (card: Pick<CreditCard, "billingCycle">, today: Date = new Date()): BillingPeriod => {
  const day = card.billingCycle.statementDate;
  const thisMonth = format(today, "yyyy-MM");
  const todayStr = ymd(today);
  const thisEnd = dueDateFor(thisMonth, day);
  // A statement day that is today still belongs to the period that closes today.
  return thisEnd >= todayStr
    ? periodForMonth(day, thisMonth)
    : periodForMonth(day, format(addMonths(today, 1), "yyyy-MM"));
};

/** "21 Oct to 20 Nov" (adds the year when the period crosses into another year than today's). */
export const formatPeriod = (p: BillingPeriod): string => {
  const a = parseISO(p.start);
  const b = parseISO(p.end);
  const withYear = a.getFullYear() !== b.getFullYear();
  return `${format(a, withYear ? "d MMM yyyy" : "d MMM")} to ${format(b, withYear ? "d MMM yyyy" : "d MMM")}`;
};
