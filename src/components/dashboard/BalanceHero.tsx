import { ArrowRight, Calendar, ShieldCheck } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";
import { formatCurrency } from "../../utils/formatters";
import { LiquidAssetsArt, SpendingArt } from "./HeroArt";
import { StatusBadge } from "../common/StatusBadge";

interface BalanceHeroProps {
  month: string;
  isCurrentMonth: boolean;
  totalBalance: number;
  netWorth: number;
  totalCCSpent: number;
  activeBucketsCount: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyExpensesCount: number;
  prevMonthExpenses: number;
  prevMonth: string;
  budgetLimit: number;
  budgetUtilization: number;
  expectedPacing: number;
  dailySafeSpend: number;
  daysToPayday: number;
  salaryDay: number;
  salaryBank: string | null;
  emergencyBalance: number;
  monthsBuffer: number;
}

export const BalanceHero = ({
  month,
  isCurrentMonth,
  totalBalance,
  netWorth,
  totalCCSpent,
  activeBucketsCount,
  monthlyIncome,
  monthlyExpenses,
  monthlyExpensesCount,
  prevMonthExpenses,
  prevMonth,
  budgetLimit,
  budgetUtilization,
  expectedPacing,
  dailySafeSpend,
  daysToPayday,
  salaryDay,
  salaryBank,
  emergencyBalance,
  monthsBuffer,
}: BalanceHeroProps) => {
  const navigate = useNavigate();
  const monthName = format(parseISO(`${month}-01`), "MMMM");
  const prevMonthName = format(parseISO(`${prevMonth}-01`), "MMM");

  const budgetLeft = budgetLimit - monthlyExpenses;
  const isOverBudget = budgetLimit > 0 && budgetLeft < 0;
  const isAheadOfPace =
    isCurrentMonth &&
    budgetLimit > 0 &&
    !isOverBudget &&
    budgetUtilization > expectedPacing + 12;

  const momDelta =
    prevMonthExpenses > 0
      ? ((monthlyExpenses - prevMonthExpenses) / prevMonthExpenses) * 100
      : null;

  const pacingLabel =
    budgetLimit === 0
      ? "No budget set"
      : isOverBudget
        ? "Over budget"
        : isAheadOfPace
          ? "Above pace"
          : "On track";

  const pacingTone =
    budgetLimit === 0 ? "neutral" : isOverBudget ? "danger" : isAheadOfPace ? "warning" : "success";

  return (
    <section
      aria-label={`${monthName} position summary`}
      className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
    >
      {/* Left: Net Liquidity & Safe Spend */}
      <div className="flex flex-col justify-between gap-5">
        <div className="flex items-start gap-4">
          <LiquidAssetsArt />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Total liquid assets{!isCurrentMonth && <span className="text-gray-400"> · today</span>}
              </span>
              <button
                type="button"
                onClick={() => navigate("/accounts")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
              >
                {activeBucketsCount} {activeBucketsCount === 1 ? "bucket" : "buckets"}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <p className="text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
              {formatCurrency(totalBalance)}
            </p>

            <p className="text-sm text-gray-500 dark:text-gray-400">
              Net after credit cards{" "}
              <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">
                {formatCurrency(netWorth)}
              </strong>
              {totalCCSpent > 0 && (
                <span className="text-gray-400">
                  {" "}
                  ({formatCurrency(totalCCSpent)} CC balance)
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Safe to spend today (current month only — it's based on today's date) */}
        {isCurrentMonth ? (
          <div className="flex items-center justify-between gap-4 rounded-md bg-gray-50 px-4 py-3 dark:bg-gray-800/60">
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {budgetLimit > 0 ? "Safe to spend today" : "Daily spend guidance"}
              </p>
              {budgetLimit > 0 ? (
                <p className="mt-0.5 text-lg font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
                  {formatCurrency(dailySafeSpend)}
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    {" "}
                    / day
                  </span>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate("/budget")}
                  className="mt-0.5 text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400"
                >
                  Set a monthly budget →
                </button>
              )}
            </div>
            <div className="shrink-0 text-right">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200">
                <Calendar className="h-3.5 w-3.5 text-primary-500" />
                {daysToPayday}d to payday
              </span>
              <p className="mt-0.5 text-xs text-gray-400">
                {salaryBank ? `${salaryBank} · ` : ""}Day {salaryDay}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 rounded-md bg-gray-50 px-4 py-3 dark:bg-gray-800/60">
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{monthName} result</p>
              <p className="mt-0.5 text-lg font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
                {formatCurrency(monthlyExpenses)}
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400"> spent</span>
              </p>
            </div>
            <p className="shrink-0 text-right text-xs text-gray-500 dark:text-gray-400">
              {budgetLimit > 0
                ? isOverBudget
                  ? `${formatCurrency(-budgetLeft)} over budget`
                  : `${formatCurrency(budgetLeft)} under budget`
                : "No budget set"}
            </p>
          </div>
        )}
      </div>

      {/* Right: Monthly Cashflow & Budget Pacing */}
      <div className="flex flex-col justify-between gap-5 border-t border-gray-100 pt-5 @3xl:border-l @3xl:border-t-0 @3xl:pl-8 @3xl:pt-0 dark:border-gray-800">
        <div className="flex items-start gap-4">
          <SpendingArt />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Spent in {monthName}
              </span>
              <StatusBadge tone={pacingTone}>{pacingLabel}</StatusBadge>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-2xl font-bold tracking-tight text-gray-900 tabular-nums md:text-3xl dark:text-white">
                {formatCurrency(monthlyExpenses)}
              </p>
              {momDelta !== null && (
                <span
                  className={`text-xs font-semibold ${
                    momDelta > 10
                      ? "text-rose-600 dark:text-rose-400"
                      : momDelta < -5
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {momDelta > 0 ? `+${momDelta.toFixed(0)}%` : `${momDelta.toFixed(0)}%`} vs{" "}
                  {prevMonthName}
                </span>
              )}
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400">
              {monthlyExpensesCount} {monthlyExpensesCount === 1 ? "expense" : "expenses"} · Income{" "}
              <strong className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                {formatCurrency(monthlyIncome)}
              </strong>
            </p>
          </div>
        </div>

        {/* Budget Progress Bar */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500 dark:text-gray-400">
              {budgetLimit > 0 ? `Budget ${formatCurrency(budgetLimit)}` : "Monthly budget"}
            </span>
            {budgetLimit > 0 ? (
              <span
                className={`font-semibold tabular-nums ${
                  isOverBudget
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-gray-900 dark:text-white"
                }`}
              >
                {isOverBudget
                  ? `${formatCurrency(Math.abs(budgetLeft))} over`
                  : `${formatCurrency(budgetLeft)} left`}
              </span>
            ) : (
              <span className="text-xs text-gray-400">Not configured</span>
            )}
          </div>

          <div className="relative h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isOverBudget
                  ? "bg-rose-500"
                  : isAheadOfPace
                    ? "bg-amber-500"
                    : "bg-primary-500"
              }`}
              style={{ width: `${Math.min(budgetUtilization, 100)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>
              {budgetLimit > 0
                ? `${budgetUtilization.toFixed(1)}% used${
                    isCurrentMonth ? ` · ${expectedPacing.toFixed(0)}% of month elapsed` : ""
                  }`
                : "Configure category limits in Budget"}
            </span>
            <span className="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Buffer {monthsBuffer.toFixed(1)} mo ({formatCurrency(emergencyBalance)})
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
