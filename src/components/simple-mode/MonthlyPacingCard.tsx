import { Link } from "react-router-dom";
import { TrendingDown, TrendingUp } from "lucide-react";
import { format, parseISO } from "date-fns";
import { StatusBadge } from "../common/StatusBadge";
import { formatCurrency } from "../../utils/formatters";

interface MonthlyPacingCardProps {
  month: string;
  isCurrentMonth: boolean;
  totalBudget: number;
  budgetedSpent: number;
  expectedPacing: number;
  dailySafeSpend: number | null;
  daysLeftLabel: string;
  totalPureExpense: number;
  prevMonthPureExpense: number;
  prevMonth: string;
}

export const MonthlyPacingCard = ({
  month,
  isCurrentMonth,
  totalBudget,
  budgetedSpent,
  expectedPacing,
  dailySafeSpend,
  daysLeftLabel,
  totalPureExpense,
  prevMonthPureExpense,
  prevMonth,
}: MonthlyPacingCardProps) => {
  const monthName = format(parseISO(`${month}-01`), "MMMM");
  const prevMonthName = format(parseISO(`${prevMonth}-01`), "MMM");

  const budgetLeft = totalBudget - budgetedSpent;
  const budgetPct = totalBudget > 0 ? (budgetedSpent / totalBudget) * 100 : 0;
  const isOverBudget = totalBudget > 0 && budgetLeft < 0;
  const isAbovePace =
    isCurrentMonth &&
    totalBudget > 0 &&
    !isOverBudget &&
    budgetPct > expectedPacing + 12;

  const momDelta =
    prevMonthPureExpense > 0
      ? ((totalPureExpense - prevMonthPureExpense) / prevMonthPureExpense) * 100
      : null;

  return (
    <section
      aria-label={`${monthName} budget utilization and pacing`}
      className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 md:grid-cols-2 md:gap-8 dark:border-gray-800 dark:bg-gray-900"
    >
      {/* Left: Safe to spend today / Budget remaining + MoM comparison */}
      <div className="flex flex-col justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
              {isCurrentMonth ? "Safe to spend today" : `${monthName} budget remaining`}
            </span>
            {momDelta !== null && (
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                  momDelta > 10
                    ? "text-rose-600 dark:text-rose-400"
                    : momDelta < -5
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-gray-500 dark:text-gray-400"
                }`}
              >
                {momDelta > 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {momDelta > 0 ? `+${momDelta.toFixed(0)}%` : `${momDelta.toFixed(0)}%`} vs{" "}
                {prevMonthName} ({formatCurrency(Math.round(prevMonthPureExpense))})
              </span>
            )}
          </div>

          {totalBudget > 0 ? (
            <>
              <p
                className={`mt-1 text-2xl font-bold tracking-tight tabular-nums ${
                  isOverBudget
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {dailySafeSpend !== null
                  ? `${formatCurrency(Math.round(dailySafeSpend))}/day`
                  : `${budgetLeft < 0 ? "− " : ""}${formatCurrency(Math.abs(Math.round(budgetLeft)))}`}
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {daysLeftLabel}
              </p>
            </>
          ) : (
            <div className="mt-2">
              <Link
                to="/simple/budget"
                className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400"
              >
                Set budgets to track daily safe spend →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Right: Budget utilization & pacing */}
      <div className="flex flex-col justify-center gap-2 border-t border-gray-100 pt-4 md:border-l md:border-t-0 md:pl-8 md:pt-0 dark:border-gray-800">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
              Budget utilization
            </span>
            {totalBudget > 0 && (
              <span
                className={`text-lg font-bold tabular-nums ${
                  isOverBudget
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-gray-900 dark:text-white"
                }`}
              >
                {budgetPct.toFixed(1)}%
              </span>
            )}
          </div>
          <StatusBadge
            size="sm"
            tone={
              totalBudget === 0
                ? "neutral"
                : isOverBudget
                  ? "danger"
                  : isAbovePace
                    ? "warning"
                    : "success"
            }
          >
            {totalBudget === 0
              ? "No budget"
              : isOverBudget
                ? "Over budget"
                : isAbovePace
                  ? "Above pace"
                  : "On track"}
          </StatusBadge>
        </div>

        <div className="relative h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isOverBudget
                ? "bg-rose-500"
                : isAbovePace
                  ? "bg-amber-500"
                  : "bg-primary-500"
            }`}
            style={{ width: `${Math.min(budgetPct, 100)}%` }}
          />
        </div>

        {totalBudget > 0 ? (
          <div className="flex items-center justify-between text-[11px] text-gray-400 tabular-nums">
            <span>
              {formatCurrency(Math.round(budgetedSpent))} of {formatCurrency(Math.round(totalBudget))}
              {isCurrentMonth ? ` · ${expectedPacing.toFixed(0)}% of ${monthName} elapsed` : ""}
            </span>
            <span>
              {isOverBudget
                ? `${formatCurrency(Math.abs(Math.round(budgetLeft)))} over`
                : `${formatCurrency(Math.round(budgetLeft))} left`}
            </span>
          </div>
        ) : (
          <p className="text-[11px] text-gray-400">
            Configure category budgets in Budget to track utilization.
          </p>
        )}
      </div>
    </section>
  );
};
