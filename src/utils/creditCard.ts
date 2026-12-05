import { addMonths, format } from "date-fns";
import { CreditCard } from "../types/creditCard";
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
