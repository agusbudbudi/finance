import { useEffect, useMemo, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isSameDay,
  parseISO,
  startOfMonth,
  subMonths,
} from "date-fns";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useExpenseStore } from "../../stores/useExpenseStore";
import { useFreelanceStore } from "../../stores/useFreelanceStore";
import { Drawer } from "../common/Drawer";
import { formatCurrency } from "../../utils/formatters";
import { Expense } from "../../types/expense";
import { FreelanceIncome } from "../../types/freelance";
import { EmptyState } from "../common/EmptyState";

interface CalendarOverviewProps {
  month: string; // YYYY-MM
  /** Open the day detail panel (rendered by the page). */
  onOpenDay: (data: DayData) => void;
  /** Open the all-activity panel (rendered by the page). */
  onViewAll: (activities: ActivityItem[]) => void;
}

export type ActivityItem =
  | (Expense & { activityType: "expense" })
  | (FreelanceIncome & { activityType: "income" });

export interface DayData {
  date: Date;
  expenses: Expense[];
  incomes: FreelanceIncome[];
  totalExpense: number;
  totalIncome: number;
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export const CalendarOverview = ({ month, onOpenDay, onViewAll }: CalendarOverviewProps) => {
  const [currentDate, setCurrentDate] = useState(() =>
    parseISO(`${month}-01`),
  );

  useEffect(() => {
    setCurrentDate(parseISO(`${month}-01`));
  }, [month]);

  const { expenses } = useExpenseStore();
  const { incomes } = useFreelanceStore();

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Monday-first offset (Mon=0 ... Sun=6)
  const mondayOffset = (getDay(monthStart) + 6) % 7;
  const paddingDays = Array.from({ length: mondayOffset });

  const dayMap = useMemo(() => {
    const map = new Map<string, { expenses: Expense[]; incomes: FreelanceIncome[]; totalExpense: number; totalIncome: number }>();
    const monthPrefix = format(currentDate, "yyyy-MM");

    expenses.forEach((e) => {
      if (!e.date.startsWith(monthPrefix) || e.type === "allocation") return;
      const entry = map.get(e.date) || { expenses: [], incomes: [], totalExpense: 0, totalIncome: 0 };
      entry.expenses.push(e);
      entry.totalExpense += e.amount;
      map.set(e.date, entry);
    });

    incomes.forEach((inc) => {
      if (!inc.date.startsWith(monthPrefix)) return;
      const entry = map.get(inc.date) || { expenses: [], incomes: [], totalExpense: 0, totalIncome: 0 };
      entry.incomes.push(inc);
      entry.totalIncome += inc.amount;
      map.set(inc.date, entry);
    });

    return map;
  }, [expenses, incomes, currentDate]);

  const getDayData = (date: Date): DayData => {
    const key = format(date, "yyyy-MM-dd");
    const entry = dayMap.get(key);
    return {
      date,
      expenses: entry?.expenses ?? [],
      incomes: entry?.incomes ?? [],
      totalExpense: entry?.totalExpense ?? 0,
      totalIncome: entry?.totalIncome ?? 0,
    };
  };

  const allActivities: ActivityItem[] = useMemo(
    () =>
      [
        ...expenses
          .filter((e) => e.type !== "allocation")
          .map((e) => ({ ...e, activityType: "expense" as const })),
        ...incomes.map((i) => ({ ...i, activityType: "income" as const })),
      ].sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, incomes],
  );

  const recentActivities = allActivities.slice(0, 5);
  const today = new Date();

  return (
    <section
      aria-label="Activity calendar and recent transactions"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      {/* Calendar Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            Activity calendar
          </h2>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {format(currentDate, "MMMM yyyy")} · click any day for details
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCurrentDate((d) => subMonths(d, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:border-gray-800 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCurrentDate((d) => addMonths(d, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:border-gray-800 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-1 text-[11px] font-medium text-gray-400"
          >
            {day}
          </div>
        ))}

        {paddingDays.map((_, i) => (
          <div key={`pad-${i}`} className="h-9" />
        ))}

        {daysInMonth.map((date) => {
          const data = getDayData(date);
          const isToday = isSameDay(date, today);
          const hasIncome = data.totalIncome > 0;
          const hasExpense = data.totalExpense > 0;

          return (
            <button
              key={date.toISOString()}
              type="button"
              onClick={() => onOpenDay(getDayData(date))}
              aria-label={format(date, "EEEE, d MMMM yyyy")}
              className={`relative flex h-9 flex-col items-center justify-center rounded-md text-xs transition-colors ${
                isToday
                  ? "bg-primary-500 font-semibold text-white"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
            >
              <span className="tabular-nums">{format(date, "d")}</span>
              {(hasIncome || hasExpense) && (
                <span className="mt-0.5 flex items-center gap-0.5">
                  {hasIncome && (
                    <span
                      className={`h-1 w-1 rounded-full ${
                        isToday ? "bg-white" : "bg-emerald-500"
                      }`}
                    />
                  )}
                  {hasExpense && (
                    <span
                      className={`h-1 w-1 rounded-full ${
                        isToday ? "bg-white/80" : "bg-rose-500"
                      }`}
                    />
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-center justify-end gap-4 text-[11px] text-gray-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Income
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          Expense
        </span>
      </div>

      {/* Recent Activity */}
      <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            Recent activity
          </h3>
          {allActivities.length > 0 && (
            <button
              type="button"
              onClick={() => onViewAll(allActivities)}
              className="text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
            >
              View all
            </button>
          )}
        </div>

        {recentActivities.length === 0 ? (
          <p className="py-6 text-center text-xs text-gray-400">
            No transactions recorded yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-gray-50 dark:divide-gray-800">
            {recentActivities.map((activity) => {
              const isIncome = activity.activityType === "income";
              const title = isIncome
                ? activity.client || activity.project || activity.category
                : activity.note || activity.category;

              return (
                <li
                  key={activity.id}
                  onClick={() => onOpenDay(getDayData(parseISO(activity.date)))}
                  className="flex cursor-pointer items-center justify-between gap-3 py-2.5 transition-colors hover:bg-gray-50/70 first:pt-0 last:pb-0 dark:hover:bg-gray-800/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                        isIncome
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                          : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                      }`}
                    >
                      {isIncome ? (
                        <ArrowUpCircle className="h-4 w-4" />
                      ) : (
                        <ArrowDownCircle className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                        {title}
                      </p>
                      <p className="text-xs text-gray-400">
                        {format(parseISO(activity.date), "d MMM")} ·{" "}
                        {activity.category}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold tabular-nums ${
                      isIncome
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-gray-900 dark:text-white"
                    }`}
                  >
                    {isIncome ? "+" : "-"}
                    {formatCurrency(activity.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

    </section>
  );
};

/** Transactions on one calendar day. Rendered by the page so it can sit in the side-panel column. */
export const DayDetailDrawer = ({ data, onClose }: { data: DayData | null; onClose: () => void }) => (
  <Drawer
    isOpen={!!data}
    onClose={onClose}
    title={data ? format(data.date, "EEEE, d MMMM yyyy") : "Day"}
    closeOnEscape
  >
    {data && (
    <div className="space-y-5">
      {data.incomes.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
            Income
          </p>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
            {data.incomes.map((income) => (
              <li
                key={income.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                    {income.client || income.project || income.category}
                  </p>
                  <p className="text-xs text-gray-500">{income.category}</p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  +{formatCurrency(income.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.expenses.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
            Expenses
          </p>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
            {data.expenses.map((expense) => (
              <li
                key={expense.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                    {expense.note || expense.category}
                  </p>
                  <p className="text-xs text-gray-500">{expense.category}</p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                  -{formatCurrency(expense.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.incomes.length === 0 && data.expenses.length === 0 && (
        <EmptyState size="sm" illustration="calendar" title="Nothing on this day" description="No transactions were recorded on this date." />
      )}

      {(data.totalIncome > 0 || data.totalExpense > 0) && (
        <div className="grid grid-cols-2 divide-x divide-gray-100 rounded-lg border border-gray-100 bg-gray-50/70 py-3 dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-800/40">
          <div className="text-center">
            <p className="text-xs text-gray-500">Total income</p>
            <p className="mt-0.5 text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
              {formatCurrency(data.totalIncome)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">Total expense</p>
            <p className="mt-0.5 text-sm font-bold text-rose-600 tabular-nums dark:text-rose-400">
              {formatCurrency(data.totalExpense)}
            </p>
          </div>
        </div>
      )}
    </div>
    )}
  </Drawer>
);

/** Every expense and income, newest first. */
export const ActivityDrawer = ({ activities, onClose }: { activities: ActivityItem[] | null; onClose: () => void }) => (
  <Drawer isOpen={!!activities} onClose={onClose} title="All recent activity" closeOnEscape>
    {activities && (activities.length === 0 ? (
      <EmptyState illustration="transactions" title="No activity yet" description="Transactions you log will appear here." />
    ) : (
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {activities.slice(0, 50).map((activity) => {
          const isIncome = activity.activityType === "income";
          const title = isIncome
            ? activity.client || activity.project || activity.category
            : activity.note || activity.category;

          return (
            <li
              key={activity.id}
              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                    isIncome
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                      : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                  }`}
                >
                  {isIncome ? (
                    <ArrowUpCircle className="h-4 w-4" />
                  ) : (
                    <ArrowDownCircle className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                    {title}
                  </p>
                  <p className="text-xs text-gray-500">
                    {format(parseISO(activity.date), "d MMM yyyy")} ·{" "}
                    {activity.category}
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 text-sm font-semibold tabular-nums ${
                  isIncome
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-gray-900 dark:text-white"
                }`}
              >
                {isIncome ? "+" : "-"}
                {formatCurrency(activity.amount)}
              </span>
            </li>
          );
        })}
      </ul>
    ))}
  </Drawer>
);
