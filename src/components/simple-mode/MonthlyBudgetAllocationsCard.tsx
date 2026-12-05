import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useSimpleBudgetStore } from "../../stores/useSimpleBudgetStore";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { budgetTransactions } from "../../utils/simpleBudget";
import { formatCurrency } from "../../utils/formatters";
import { getCategoryColor } from "./CategoryIllustration";

export const MonthlyBudgetAllocationsCard = ({ month }: { month: string }) => {
  const budgets = useSimpleBudgetStore((s) => s.budgets);
  const transactions = useSimpleTransactionStore((s) => s.transactions);

  const items = useMemo(
    () =>
      budgets
        .map((b) => {
          const spent = budgetTransactions(b, transactions, month).reduce(
            (s, t) => s + t.amount,
            0,
          );
          const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
          return {
            id: b.id,
            name: b.name,
            category: b.category,
            subCategory: b.subCategory,
            amount: b.amount,
            spent,
            pct,
            isOver: b.amount > 0 && spent > b.amount,
            color: getCategoryColor(b.category, "expense"),
          };
        })
        .sort((a, b) => b.pct - a.pct),
    [budgets, transactions, month],
  );

  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);

  return (
    <section
      aria-label="Monthly budget allocations"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            Budget allocations
          </h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {items.length > 0
              ? `${items.length} planned limits · ${formatCurrency(totalBudget)} total`
              : "Planned category spending limits"}
          </p>
        </div>
        <Link
          to="/simple/budget"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
        >
          Budget
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
            No budget allocations set yet.
          </p>
          <Link
            to="/simple/budget"
            className="mt-2 text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
          >
            Set category budgets →
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
          {items.slice(0, 6).map((item) => (
            <li key={item.id} className="flex flex-col gap-1.5 py-3">
              <div className="flex items-center justify-between gap-3 text-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2 w-2 shrink-0 rounded-sm"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate font-medium text-gray-900 dark:text-white">
                    {item.name}
                  </span>
                </div>
                <div className="flex shrink-0 items-baseline gap-1.5 text-right tabular-nums">
                  <span
                    className={`font-semibold ${
                      item.isOver
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-gray-900 dark:text-white"
                    }`}
                  >
                    {formatCurrency(item.spent)}
                  </span>
                  <span className="text-xs text-gray-400">
                    / {formatCurrency(item.amount)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                  <div
                    className={`h-full rounded-full ${
                      item.isOver
                        ? "bg-rose-500"
                        : item.pct >= 85
                          ? "bg-amber-500"
                          : ""
                    }`}
                    style={{
                      width: `${Math.min(item.pct, 100)}%`,
                      backgroundColor:
                        item.isOver || item.pct >= 85 ? undefined : item.color,
                    }}
                  />
                </div>
                <span
                  className={`w-11 shrink-0 text-right text-[11px] font-semibold tabular-nums ${
                    item.isOver
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {item.pct.toFixed(0)}%
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
