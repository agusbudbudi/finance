import { format, parseISO } from "date-fns";

/**
 * Local calendar day (yyyy-MM-dd) of a stored date.
 * Date-only strings are returned as-is; full timestamps (e.g. allocation records saved with
 * toISOString(), which is UTC) are converted to the user's timezone first, so an early-morning
 * WIB transfer doesn't land on the previous day/month.
 */
export const localDay = (date: string): string => {
  if (date.length <= 10) return date;
  try {
    return format(parseISO(date), "yyyy-MM-dd");
  } catch {
    return date.slice(0, 10);
  }
};

/** Local calendar month (yyyy-MM) of a stored date. See localDay. */
export const localMonth = (date: string): string => localDay(date).slice(0, 7);
