import { useMemo } from "react";
import { format, parseISO, subMonths } from "date-fns";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SimpleTransaction } from "../../types/simpleTransaction";
import { isNotCounted } from "../../utils/simpleFlows";
import { formatCurrency } from "../../utils/formatters";
import { EmptyState } from "../common/EmptyState";

const shortAxis = (v: number) => {
  if (v === 0) return "0";
  if (v >= 1_000_000) {
    const jt = v / 1_000_000;
    return `${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1)} jt`;
  }
  if (v >= 1_000) return `${Math.round(v / 1_000)} rb`;
  return String(v);
};

export const SummaryTrendChart = ({
  month,
  monthsCount = 6,
  transactions,
}: {
  month: string;
  monthsCount?: 6 | 12;
  transactions: SimpleTransaction[];
}) => {
  const data = useMemo(() => {
    const end = parseISO(`${month}-01`);
    const months = Array.from({ length: monthsCount }, (_, i) => {
      const d = subMonths(end, monthsCount - 1 - i);
      return { key: format(d, "yyyy-MM"), name: format(d, "MMM") };
    });

    return months.map((m) => {
      let earned = 0;
      let spent = 0;
      for (const t of transactions) {
        if (!t.date.startsWith(m.key) || isNotCounted(t)) continue;
        if (t.type === "income") earned += t.amount;
        else spent += t.amount;
      }
      return { ...m, earned, spent };
    });
  }, [month, monthsCount, transactions]);

  const activeMonths = data.filter((d) => d.earned > 0 || d.spent > 0);
  const divisor = Math.max(1, activeMonths.length);
  const avgEarned = data.reduce((s, d) => s + d.earned, 0) / divisor;
  const avgSpent = data.reduce((s, d) => s + d.spent, 0) / divisor;

  return (
    <section
      aria-label={`${monthsCount} month income versus spending trend`}
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            {monthsCount}-month cashflow trend
          </h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Pure income vs pure spending (transfers, loans and reimbursements excluded).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Income
            <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">
              avg {shortAxis(avgEarned)}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-primary-500" />
            Spending
            <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">
              avg {shortAxis(avgSpent)}
            </strong>
          </span>
        </div>
      </div>

      {activeMonths.length === 0 ? (
        <EmptyState
          illustration="chart"
          title="No cashflow history yet"
          description={`Transactions from the last ${monthsCount} months will appear here.`}
        />
      ) : (
        <div className="mt-4 h-[250px] w-full min-w-0">
          <ResponsiveContainer width="100%" height={250} minWidth={0}>
            <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={4}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(148,163,184,0.22)"
              />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#9ca3af", fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#9ca3af" }}
                tickFormatter={shortAxis}
                width={48}
              />
              <Tooltip
                cursor={{ fill: "rgba(148,163,184,0.1)" }}
                content={({ active, payload, label }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const earned = Number(
                    payload.find((p) => p.dataKey === "earned")?.value || 0,
                  );
                  const spent = Number(
                    payload.find((p) => p.dataKey === "spent")?.value || 0,
                  );
                  const net = earned - spent;
                  return (
                    <div className="rounded-lg border border-gray-200 bg-white p-3 text-xs shadow-lg dark:border-gray-700 dark:bg-gray-900">
                      <p className="mb-2 font-semibold text-gray-900 dark:text-white">
                        {label}
                      </p>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-6">
                          <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                            <span className="h-2 w-2 rounded-sm bg-emerald-500" />
                            Income
                          </span>
                          <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                            {formatCurrency(Math.round(earned))}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-6">
                          <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                            <span className="h-2 w-2 rounded-sm bg-primary-500" />
                            Spending
                          </span>
                          <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
                            {formatCurrency(Math.round(spent))}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-6 border-t border-gray-100 pt-1 dark:border-gray-800">
                          <span className="text-gray-500 dark:text-gray-400">Net</span>
                          <span
                            className={`font-semibold tabular-nums ${
                              net >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {net >= 0 ? "+" : "− "}
                            {formatCurrency(Math.abs(Math.round(net)))}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar dataKey="earned" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar dataKey="spent" fill="#3069fe" radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
