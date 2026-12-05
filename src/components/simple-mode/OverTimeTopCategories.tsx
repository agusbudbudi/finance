import { useMemo } from "react";
import { format, parseISO, subMonths } from "date-fns";
import type { SimpleTransaction } from "../../types/simpleTransaction";
import { isNotCounted } from "../../utils/simpleFlows";
import { formatCurrency } from "../../utils/formatters";
import { getCategoryColor } from "./CategoryIllustration";

export const OverTimeTopCategories = ({
  month,
  monthsCount = 6,
  transactions,
}: {
  month: string;
  monthsCount?: 6 | 12;
  transactions: SimpleTransaction[];
}) => {
  const { rows, total, activeMonths } = useMemo(() => {
    const end = parseISO(`${month}-01`);
    const monthKeys = new Set(
      Array.from({ length: monthsCount }, (_, i) =>
        format(subMonths(end, monthsCount - 1 - i), "yyyy-MM"),
      ),
    );
    const monthsWithSpend = new Set<string>();
    const map = new Map<string, number>();

    for (const t of transactions) {
      if ((t.type || "expense") !== "expense" || isNotCounted(t)) continue;
      const m = t.date.slice(0, 7);
      if (!monthKeys.has(m)) continue;
      monthsWithSpend.add(m);
      const key = t.category || "Other";
      map.set(key, (map.get(key) ?? 0) + t.amount);
    }

    const sorted = [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, amount]) => ({
        name,
        amount,
        color: getCategoryColor(name, "expense"),
      }));

    return {
      rows: sorted.slice(0, 7),
      total: sorted.reduce((s, r) => s + r.amount, 0),
      activeMonths: Math.max(1, monthsWithSpend.size),
    };
  }, [month, monthsCount, transactions]);

  return (
    <section
      aria-label="Top spending categories over time"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            Top categories ({monthsCount}M)
          </h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Cumulative pure spending and monthly average across active months.
          </p>
        </div>
        {total > 0 && (
          <span className="shrink-0 text-xs font-semibold text-gray-500 tabular-nums dark:text-gray-400">
            Total {formatCurrency(Math.round(total))}
          </span>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-400">
          No pure spending recorded in the last {monthsCount} months.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
            {rows.map((r) => (
              <div
                key={r.name}
                style={{
                  backgroundColor: r.color,
                  width: `${total > 0 ? (r.amount / total) * 100 : 0}%`,
                }}
                title={`${r.name}: ${formatCurrency(Math.round(r.amount))}`}
              />
            ))}
          </div>

          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {rows.map((r) => {
              const pct = total > 0 ? (r.amount / total) * 100 : 0;
              const avg = r.amount / activeMonths;
              return (
                <li key={r.name} className="flex flex-col gap-1.5 py-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-sm"
                        style={{ backgroundColor: r.color }}
                      />
                      <span className="truncate font-medium text-gray-800 dark:text-gray-200">
                        {r.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-baseline gap-2 text-right tabular-nums">
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {formatCurrency(Math.round(r.amount))}
                      </span>
                      <span className="w-10 text-xs text-gray-400">
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(pct, 100)}%`,
                          backgroundColor: r.color,
                        }}
                      />
                    </div>
                    <span className="shrink-0 text-[11px] text-gray-400 tabular-nums">
                      {formatCurrency(Math.round(avg))}/mo avg
                    </span>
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
