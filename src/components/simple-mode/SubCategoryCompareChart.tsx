import { useMemo } from "react";
import { format, parseISO } from "date-fns";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SimpleTransaction } from "../../types/simpleTransaction";
import { isNotCounted } from "../../utils/simpleFlows";
import { previousMonth } from "../../utils/monthCompare";
import { formatCurrency } from "../../utils/formatters";
import { EmptyState } from "../common/EmptyState";
import { VsLastMonth } from "./VsLastMonth";

/** Sub categories shown by name; the rest fold into "Other" so the x axis stays readable. */
const MAX_SUBS = 10;

const shortAxis = (v: number) => {
  if (v === 0) return "0";
  if (v >= 1_000_000) {
    const jt = v / 1_000_000;
    return `${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1)} jt`;
  }
  if (v >= 1_000) return `${Math.round(v / 1_000)} rb`;
  return String(v);
};

const clip = (s: string, n = 14) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

interface Point {
  name: string;
  category: string;
  current: number;
  previous: number;
}

/**
 * Spending per sub category, this month against last month: one point per sub category on the x
 * axis, one line per month. Where the lines pull apart is where the month changed.
 */
export const SubCategoryCompareChart = ({
  month,
  transactions,
}: {
  month: string; // yyyy-MM
  transactions: SimpleTransaction[];
}) => {
  const prev = previousMonth(month);
  const monthName = format(parseISO(`${month}-01`), "MMMM");
  const prevName = format(parseISO(`${prev}-01`), "MMMM");

  const { data, total, prevTotal } = useMemo(() => {
    // Pure spending only: transfers, switching out and card bill payments aren't spending.
    const rows = new Map<string, Point>();
    let cur = 0;
    let old = 0;
    for (const t of transactions) {
      if ((t.type || "expense") !== "expense" || isNotCounted(t)) continue;
      const isCur = t.date.startsWith(month);
      if (!isCur && !t.date.startsWith(prev)) continue;
      const category = t.category || "Other";
      const name = t.subCategory || category;
      const key = `${category} > ${name}`;
      const row = rows.get(key) ?? { name, category, current: 0, previous: 0 };
      if (isCur) {
        row.current += t.amount;
        cur += t.amount;
      } else {
        row.previous += t.amount;
        old += t.amount;
      }
      rows.set(key, row);
    }
    const sorted = [...rows.values()].sort((a, b) => Math.max(b.current, b.previous) - Math.max(a.current, a.previous));
    const top = sorted.slice(0, MAX_SUBS);
    const rest = sorted.slice(MAX_SUBS);
    const points: Point[] =
      rest.length > 0
        ? [
            ...top,
            {
              name: "Other",
              category: `${rest.length} more sub categories`,
              current: rest.reduce((s, r) => s + r.current, 0),
              previous: rest.reduce((s, r) => s + r.previous, 0),
            },
          ]
        : top;
    return { data: points, total: cur, prevTotal: old };
  }, [transactions, month, prev]);

  return (
    <section
      aria-label={`Spending per sub category, ${monthName} compared with ${prevName}`}
      className="flex flex-col gap-4 rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">Sub category spending vs {prevName}</h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Each sub category this month against last month (transfers and reimbursements excluded).
          </p>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {monthName}{" "}
            <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">{formatCurrency(Math.round(total))}</strong>
          </span>
          <VsLastMonth current={total} previous={prevTotal} prevMonthName={prevName} goodWhen="down" />
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          illustration="chart"
          title="No spending to compare"
          description={`Spending in ${monthName} or ${prevName} will show up here.`}
        />
      ) : (
        <>
          <div className="flex items-center gap-4 text-xs text-gray-600 dark:text-gray-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-5 rounded-full" style={{ backgroundColor: "var(--series-1)" }} />
              {monthName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-5 border-t-2 border-dashed" style={{ borderColor: "var(--series-other)" }} />
              {prevName}
            </span>
          </div>

          <div className="h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height={280} minWidth={0}>
              <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#9ca3af" }}
                  tickFormatter={(v: string) => clip(v)}
                  interval={0}
                  angle={-30}
                  textAnchor="end"
                  height={64}
                  dy={6}
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#9ca3af" }} tickFormatter={shortAxis} width={48} />
                <Tooltip
                  cursor={{ stroke: "rgba(148,163,184,0.5)", strokeWidth: 1 }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const p = payload[0].payload as Point;
                    const diff = p.current - p.previous;
                    return (
                      <div className="rounded-lg border border-gray-200 bg-white p-3 text-xs shadow-lg dark:border-gray-700 dark:bg-gray-900">
                        <p className="font-semibold text-gray-900 dark:text-white">{p.name}</p>
                        <p className="mb-2 text-gray-500 dark:text-gray-400">{p.category}</p>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-6">
                            <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--series-1)" }} />
                              {monthName}
                            </span>
                            <span className="font-semibold text-gray-900 tabular-nums dark:text-white">{formatCurrency(Math.round(p.current))}</span>
                          </div>
                          <div className="flex items-center justify-between gap-6">
                            <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--series-other)" }} />
                              {prevName}
                            </span>
                            <span className="font-semibold text-gray-900 tabular-nums dark:text-white">{formatCurrency(Math.round(p.previous))}</span>
                          </div>
                          {diff !== 0 && (
                            <div className="flex items-center justify-between gap-6 border-t border-gray-100 pt-1 dark:border-gray-800">
                              <span className="text-gray-500 dark:text-gray-400">Difference</span>
                              <span className={`font-semibold tabular-nums ${diff > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                                {diff > 0 ? "+" : "-"}
                                {formatCurrency(Math.abs(Math.round(diff)))}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Line
                  type="linear"
                  dataKey="previous"
                  stroke="var(--series-other)"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 3, strokeWidth: 0, fill: "var(--series-other)" }}
                  activeDot={{ r: 5, strokeWidth: 0 }}
                  isAnimationActive={false}
                />
                <Line
                  type="linear"
                  dataKey="current"
                  stroke="var(--series-1)"
                  strokeWidth={2}
                  dot={{ r: 3, strokeWidth: 0, fill: "var(--series-1)" }}
                  activeDot={{ r: 5, strokeWidth: 0 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="sr-only">
            {data.map((d) => `${d.name}: ${formatCurrency(Math.round(d.current))} in ${monthName}, ${formatCurrency(Math.round(d.previous))} in ${prevName}.`).join(" ")}
          </p>
        </>
      )}
    </section>
  );
};
