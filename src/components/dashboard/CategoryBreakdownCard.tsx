import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { formatCurrency } from "../../utils/formatters";
import { EmptyState } from "../common/EmptyState";

export interface CategorySpendItem {
  key: string;
  label: string;
  amount: number;
  budget: number;
}

interface CategoryBreakdownCardProps {
  categories: CategorySpendItem[];
  totalSpent: number;
  monthName: string;
  onQuickLogExpense: () => void;
}

const BAR_COLORS = [
  "#3069fe",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#f43f5e",
  "#06b6d4",
  "#64748b",
];

export const CategoryBreakdownCard = ({
  categories,
  totalSpent,
  monthName,
  onQuickLogExpense,
}: CategoryBreakdownCardProps) => {
  const navigate = useNavigate();
  const topCategories = categories.slice(0, 6);
  const withSpend = categories.filter((c) => c.amount > 0);

  return (
    <section
      aria-label="Spending by category"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            Where your money went
          </h2>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {monthName} spending vs category budget
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/spending")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
        >
          All expenses
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {topCategories.length === 0 ? (
        <EmptyState
          size="sm"
          illustration="chart"
          title={`No spending in ${monthName} yet`}
          description="Expenses and category budgets show up here."
          action={
            <button type="button" onClick={onQuickLogExpense} className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400">
              Log an expense →
            </button>
          }
        />
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          {/* Proportional stacked bar */}
          {totalSpent > 0 && withSpend.length > 0 && (
            <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
              {withSpend.slice(0, 7).map((cat, idx) => (
                <div
                  key={cat.key}
                  style={{
                    backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                    width: `${(cat.amount / totalSpent) * 100}%`,
                  }}
                  title={`${cat.label}: ${formatCurrency(cat.amount)}`}
                />
              ))}
            </div>
          )}

          {/* Category rows */}
          <ul className="divide-y divide-gray-50 dark:divide-gray-800">
            {topCategories.map((cat, idx) => {
              const hasBudget = cat.budget > 0;
              const pctBudget = hasBudget
                ? (cat.amount / cat.budget) * 100
                : totalSpent > 0
                  ? (cat.amount / totalSpent) * 100
                  : 0;
              const isOver = hasBudget && cat.amount > cat.budget;
              const isNear = hasBudget && !isOver && pctBudget >= 85;
              const dotColor = BAR_COLORS[idx % BAR_COLORS.length];

              return (
                <li key={cat.key} className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-sm"
                        style={{ backgroundColor: dotColor }}
                      />
                      <span className="truncate font-medium text-gray-800 dark:text-gray-200">
                        {cat.label}
                      </span>
                      {isOver && (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-600 dark:bg-rose-900/30 dark:text-rose-300">
                          Over
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-baseline gap-1.5 text-right tabular-nums">
                      <span
                        className={`font-semibold ${
                          isOver
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-gray-900 dark:text-white"
                        }`}
                      >
                        {formatCurrency(cat.amount)}
                      </span>
                      {hasBudget ? (
                        <span className="text-xs text-gray-400">
                          / {formatCurrency(cat.budget)}
                        </span>
                      ) : totalSpent > 0 ? (
                        <span className="w-10 text-xs text-gray-400">
                          {((cat.amount / totalSpent) * 100).toFixed(0)}%
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOver
                          ? "bg-rose-500"
                          : isNear
                            ? "bg-amber-500"
                            : ""
                      }`}
                      style={{
                        width: `${Math.min(pctBudget, 100)}%`,
                        backgroundColor: isOver || isNear ? undefined : dotColor,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
};

