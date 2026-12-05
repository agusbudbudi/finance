import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatCurrency } from "../../utils/formatters";

interface ExpenseDataItem {
  month: string;
  name: string;
  spent: number;
  earned: number;
}

interface SpendingAnalyticsChartProps {
  expenseData: ExpenseDataItem[];
}

const shortAxis = (v: number) => {
  if (v === 0) return "0";
  if (v >= 1_000_000) {
    const jt = v / 1_000_000;
    return `${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1)} jt`;
  }
  if (v >= 1_000) return `${Math.round(v / 1_000)} rb`;
  return String(v);
};

export const SpendingAnalyticsChart = ({
  expenseData,
}: SpendingAnalyticsChartProps) => {
  const navigate = useNavigate();

  const monthsCount = expenseData.length;
  const avgEarned =
    monthsCount > 0
      ? expenseData.reduce((s, d) => s + d.earned, 0) / monthsCount
      : 0;
  const avgSpent =
    monthsCount > 0
      ? expenseData.reduce((s, d) => s + d.spent, 0) / monthsCount
      : 0;

  return (
    <section
      aria-label="Income versus spending trend"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            Income vs spending
          </h2>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Last {Math.max(1, monthsCount)} {monthsCount === 1 ? "month" : "months"} cashflow comparison
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/budget")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
        >
          Budget
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-3 dark:border-gray-800">
        <div className="flex items-center gap-4 text-xs">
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

      {expenseData.length === 0 ? (
        <div className="flex h-60 flex-col items-center justify-center text-center">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
            No monthly budgets recorded yet
          </p>
          <button
            type="button"
            onClick={() => navigate("/budget")}
            className="mt-2 text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
          >
            Create your first monthly plan →
          </button>
        </div>
      ) : (
        <div className="mt-4 h-60 w-full min-w-0">
          <ResponsiveContainer width="100%" height={240} minWidth={0}>
            <BarChart
              data={expenseData}
              margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
              barGap={4}
            >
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
                width={46}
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
                            {formatCurrency(earned)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-6">
                          <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                            <span className="h-2 w-2 rounded-sm bg-primary-500" />
                            Spending
                          </span>
                          <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
                            {formatCurrency(spent)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-6 border-t border-gray-100 pt-1 dark:border-gray-800">
                          <span className="text-gray-500 dark:text-gray-400">
                            Net
                          </span>
                          <span
                            className={`font-semibold tabular-nums ${
                              net >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {net >= 0 ? "+" : "-"}
                            {formatCurrency(Math.abs(net))}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="earned"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              />
              <Bar
                dataKey="spent"
                fill="#3069fe"
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
