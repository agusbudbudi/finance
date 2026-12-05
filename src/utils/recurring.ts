import { RecurringTransaction } from "../types/recurring";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** yyyy-MM-dd for a due day in a month, clamped to the month's last day (e.g. day 31 in Feb → 28/29). */
export const dueDateFor = (month: string, dueDay: number) => {
  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const day = Math.min(Math.max(1, dueDay), lastDay);
  return `${month}-${String(day).padStart(2, "0")}`;
};

/** All dates (yyyy-MM-dd) in a month that fall on a weekday (0 = Sunday). */
export const weekdayDatesIn = (month: string, weekday: number) => {
  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const dates: string[] = [];
  for (let d = 1; d <= lastDay; d++) {
    if (new Date(y, m - 1, d).getDay() === weekday) dates.push(`${month}-${String(d).padStart(2, "0")}`);
  }
  return dates;
};

export interface BillForMonth {
  /** Whether the bill falls due in this month at all (yearly bills only in their due month). */
  isDue: boolean;
  /** What this month costs: amount × occurrences for weekly, amount for monthly/yearly when due, else 0. */
  amount: number;
  /** First due date in the month, or null when not due. */
  dueDate: string | null;
  /** How many times it's charged this month (weekly: 4–5). */
  occurrences: number;
  /** Short human schedule, e.g. "Day 5", "Every Monday · 4×", "Yearly · March". */
  schedule: string;
}

/**
 * How a recurring template behaves in a given month (yyyy-MM).
 * - monthly: due once, on dueDay (clamped to month end).
 * - weekly: due every dueWeekday; posted as one expense of amount × occurrences.
 * - yearly: due only in dueMonth. Templates saved before dueMonth existed are treated as due every month
 *   (the old behaviour) until the user sets a due month.
 */
export const billForMonth = (
  sub: Pick<RecurringTransaction, "frequency" | "amount" | "dueDay" | "dueWeekday" | "dueMonth">,
  month: string,
): BillForMonth => {
  if (sub.frequency === "weekly") {
    const weekday = sub.dueWeekday ?? 1;
    const dates = weekdayDatesIn(month, weekday);
    return {
      isDue: dates.length > 0,
      amount: sub.amount * dates.length,
      dueDate: dates[0] ?? null,
      occurrences: dates.length,
      schedule: `Every ${WEEKDAYS[weekday]} · ${dates.length}×`,
    };
  }
  if (sub.frequency === "yearly") {
    const monthNum = Number(month.slice(5, 7));
    const isDue = sub.dueMonth == null || sub.dueMonth === monthNum;
    const dueName = sub.dueMonth != null ? MONTH_NAMES[sub.dueMonth - 1] : "every month";
    return {
      isDue,
      amount: isDue ? sub.amount : 0,
      dueDate: isDue ? dueDateFor(month, sub.dueDay) : null,
      occurrences: isDue ? 1 : 0,
      schedule: isDue ? `Yearly · day ${sub.dueDay}` : `Yearly · due ${dueName}`,
    };
  }
  return {
    isDue: true,
    amount: sub.amount,
    dueDate: dueDateFor(month, sub.dueDay),
    occurrences: 1,
    schedule: `Day ${sub.dueDay}`,
  };
};
