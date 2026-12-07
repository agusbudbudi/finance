import { format, parseISO, subMonths } from "date-fns";

/** The month before `month` (both yyyy-MM). */
export const previousMonth = (month: string): string => format(subMonths(parseISO(`${month}-01`), 1), "yyyy-MM");

/**
 * Default month for Simple Mode. Reconciliation happens early in the month for the month just
 * ended, so on days 1 to 10 it opens on last month.
 */
export const defaultSimpleMonth = (now: Date = new Date()): string =>
  now.getDate() <= 10 ? previousMonth(format(now, "yyyy-MM")) : format(now, "yyyy-MM");

export interface MonthDelta {
  /** current minus previous */
  diff: number;
  /** null when there is nothing to compare against */
  pct: number | null;
}

export const monthDelta = (current: number, previous: number): MonthDelta => ({
  diff: current - previous,
  pct: previous > 0 ? Math.round(((current - previous) / previous) * 100) : null,
});
