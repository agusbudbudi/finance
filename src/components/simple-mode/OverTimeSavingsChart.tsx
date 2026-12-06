import { useMemo } from "react";
import { format, parseISO, subMonths } from "date-fns";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SimpleTransaction } from "../../types/simpleTransaction";
import { isNotCounted } from "../../utils/simpleFlows";
import { formatCurrency } from "../../utils/formatters";
import { EmptyState } from "../common/EmptyState";

export const OverTimeSavingsChart = ({
  month,
  monthsCount = 6,
  transactions,
}: {
  month: string;
  monthsCount?: 6 | 12;
  transactions: SimpleTransaction[];
}) => {
  const { data, totalSaved, avgRate, hasData } = useMemo(() => {
    const end = parseISO(`${month}-01`);
    const rows = Array.from({ length: monthsCount }, (_, i) => {
      const d = subMonths(end, monthsCount - 1 - i);
      const key = format(d, "yyyy-MM");
      let earned = 0;
      let spent = 0;
      for (const t of transactions) {
        if (!t.date.startsWith(key) || isNotCounted(t)) continue;
        if (t.type === "income") earned += t.amount;
        else spent += t.amount;
      }
      const net = earned - spent;
      const rate = earned > 0 ? Math.round((net / earned) * 100) : null;
      return {
        key,
        name: format(d, "MMM"),
        earned,
        spent,
        net,
        rate: rate ?? 0,
        hasIncome: earned > 0,
      };
    });

    const withIncome = rows.filter((r) => r.hasIncome);
    const totalEarned = withIncome.reduce((s, r) => s + r.earned, 0);
    const totalNet = rows.reduce((s, r) => s + r.net, 0);
    const avg =
      totalEarned > 0 ? (withIncome.reduce((s, r) => s + r.net, 0) / totalEarned) * 100 : null;

    return {
      data: rows,
      totalSaved: totalNet,
      avgRate: avg,
      hasData: rows.some((r) => r.earned > 0 || r.spent > 0),
    };
  }, [month, monthsCount, transactions]);

  return (
    <section
      aria-label="Savings rate trend"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            Savings rate over time
          </h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Share of pure income kept each month over the last {monthsCount} months.
          </p>
        </div>

        {hasData && (
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="text-gray-500 dark:text-gray-400">
              Avg rate{" "}
              <strong
                className={`font-semibold tabular-nums ${
                  (avgRate ?? 0) < 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {avgRate !== null ? `${avgRate.toFixed(0)}%` : "-"}
              </strong>
            </span>
            <span className="text-gray-500 dark:text-gray-400">
              Net kept{" "}
              <strong
                className={`font-semibold tabular-nums ${
                  totalSaved < 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-gray-900 dark:text-white"
                }`}
              >
                {totalSaved < 0 ? "− " : "+"}
                {formatCurrency(Math.abs(Math.round(totalSaved)))}
              </strong>
            </span>
          </div>
        )}
      </div>

      {!hasData ? (
        <EmptyState
          illustration="chart"
          title="No savings data yet"
          description="Monthly savings rate will appear once income and spending are recorded."
        />
      ) : (
        <div className="mt-4 h-[210px] w-full min-w-0">
          <ResponsiveContainer width="100%" height={210} minWidth={0}>
            <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="savingsRateFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(148,163,184,0.22)"
              />
              <ReferenceLine y={0} stroke="rgba(148,163,184,0.4)" />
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
                tickFormatter={(v) => `${v}%`}
                width={42}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const row = payload[0].payload as (typeof data)[number];
                  return (
                    <div className="rounded-lg border border-gray-200 bg-white p-3 text-xs shadow-lg dark:border-gray-700 dark:bg-gray-900">
                      <p className="mb-1.5 font-semibold text-gray-900 dark:text-white">
                        {label}
                      </p>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-6">
                          <span className="text-gray-500 dark:text-gray-400">
                            Savings rate
                          </span>
                          <span
                            className={`font-semibold tabular-nums ${
                              row.rate < 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {row.hasIncome ? `${row.rate}%` : "No income"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-6">
                          <span className="text-gray-500 dark:text-gray-400">
                            Left over
                          </span>
                          <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
                            {row.net < 0 ? "− " : "+"}
                            {formatCurrency(Math.abs(Math.round(row.net)))}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="rate"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#savingsRateFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
