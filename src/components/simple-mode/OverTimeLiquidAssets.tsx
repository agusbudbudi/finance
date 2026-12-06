import { useMemo, useState } from "react";
import { format, parseISO, subMonths } from "date-fns";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Account } from "../../types/account";
import type { SimpleTransaction } from "../../types/simpleTransaction";
import type { StatementBalance } from "../../stores/useStatementStore";
import { accountMonth } from "../../utils/accountBalance";
import { formatCurrency } from "../../utils/formatters";
import { plural } from "../../utils/plural";
import { BankLogo } from "../common/BankLogo";
import { EmptyState } from "../common/EmptyState";

interface Props {
  /** Current month (YYYY-MM); the window ends here. */
  month: string;
  monthsCount?: 6 | 12;
  accounts: Account[];
  transactions: SimpleTransaction[];
  statements: StatementBalance[];
  onSelectAccount?: (account: Account) => void;
}

interface MonthRow {
  key: string;
  name: string;
  /** Sum of the accounts that have a balance this month; null when none do. */
  total: number | null;
  knownCount: number;
  balances: { account: Account; closing: number | null }[];
}

/** Total is the brand blue; accounts get the categorical palette without it. */
const TOTAL_COLOR = "#3069fe";
const ACCOUNT_COLORS = ["#f59e0b", "#10b981", "#a855f7", "#f43f5e", "#06b6d4", "#f97316", "#84cc16", "#ec4899", "#6366f1", "#94a3b8"];

const monthLabel = (key: string, pattern = "MMM") => format(parseISO(`${key}-01`), pattern);

const compact = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${Math.round(v / 1_000)}K`;
  return `${v}`;
};

/**
 * Total liquid assets at the end of each month (the current month shows today's balance),
 * computed from e-statement balances, starting balances and transactions. Selecting a month
 * shows that month's total and per-account breakdown.
 */
export const OverTimeLiquidAssets = ({
  month,
  monthsCount = 6,
  accounts,
  transactions,
  statements,
  onSelectAccount,
}: Props) => {
  const rows = useMemo<MonthRow[]>(() => {
    const end = parseISO(`${month}-01`);
    return Array.from({ length: monthsCount }, (_, i) => {
      const d = subMonths(end, monthsCount - 1 - i);
      const key = format(d, "yyyy-MM");
      const balances = accounts.map((account) => ({
        account,
        closing: accountMonth(account, key, accounts, transactions, statements).closing,
      }));
      const known = balances.filter((b) => b.closing !== null);
      return {
        key,
        name: format(d, "MMM"),
        total: known.length > 0 ? known.reduce((s, b) => s + (b.closing ?? 0), 0) : null,
        knownCount: known.length,
        balances,
      };
    });
  }, [month, monthsCount, accounts, transactions, statements]);

  // Accounts that have a balance in at least one month of the window get a line.
  const charted = useMemo(
    () =>
      accounts
        .filter((a) => rows.some((r) => r.balances.some((b) => b.account.id === a.id && b.closing !== null)))
        .map((account, i) => ({ account, color: ACCOUNT_COLORS[i % ACCOUNT_COLORS.length], dataKey: `a_${account.id}` })),
    [accounts, rows],
  );
  const colorOf = (id: string) => charted.find((c) => c.account.id === id)?.color;

  const chartData = useMemo(
    () =>
      rows.map((r) => {
        const point: Record<string, string | number | null> = { key: r.key, total: r.total };
        for (const b of r.balances) point[`a_${b.account.id}`] = b.closing;
        return point;
      }),
    [rows],
  );

  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const [picked, setPicked] = useState<string | null>(null);
  // Default to the latest month that has a balance; fall back to the current month.
  const latestWithData = [...rows].reverse().find((r) => r.total !== null)?.key ?? month;
  const selectedKey = picked && rows.some((r) => r.key === picked) ? picked : latestWithData;
  const selectedIdx = rows.findIndex((r) => r.key === selectedKey);
  const selected = rows[selectedIdx];
  const previous = selectedIdx > 0 ? rows[selectedIdx - 1] : undefined;
  const change =
    selected?.total != null && previous?.total != null ? selected.total - previous.total : null;
  const isCurrent = selectedKey === month;
  const hasData = rows.some((r) => r.total !== null);

  const breakdown = (selected?.balances ?? [])
    .slice()
    .sort((a, b) => (b.closing ?? -Infinity) - (a.closing ?? -Infinity));

  return (
    <section
      aria-label="Liquid assets over time"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">Liquid assets over time</h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Total and each account at month end. Select a month to see its breakdown.
          </p>
        </div>

        {hasData && selected && (
          <div className="text-right">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {format(parseISO(`${selectedKey}-01`), "MMMM yyyy")}
              {isCurrent ? " · today" : " · month end"}
            </p>
            <p className="text-xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
              {selected.total === null ? "-" : formatCurrency(Math.round(selected.total))}
            </p>
            {change !== null && (
              <p
                className={`text-xs font-semibold tabular-nums ${
                  change < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {change < 0 ? "− " : "+"}
                {formatCurrency(Math.abs(Math.round(change)))}
                <span className="font-normal text-gray-500 dark:text-gray-400"> vs {previous?.name}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {!hasData ? (
        <EmptyState
          illustration="chart"
          title="No balances yet"
          description="Import an e-statement or set a starting balance on an account to track liquid assets month by month."
        />
      ) : (
        <>
          {/* Legend: click to show or hide a line */}
          <div role="group" aria-label="Lines shown" className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">
            {[{ dataKey: "total", label: "Total", color: TOTAL_COLOR }, ...charted.map((c) => ({ dataKey: c.dataKey, label: c.account.name, color: c.color }))].map(
              (item) => {
                const off = hidden.has(item.dataKey);
                return (
                  <button
                    key={item.dataKey}
                    type="button"
                    aria-pressed={!off}
                    onClick={() => toggle(item.dataKey)}
                    className={`inline-flex items-center gap-1.5 text-xs transition-opacity ${
                      off ? "opacity-40" : "opacity-100"
                    } ${item.dataKey === "total" ? "font-semibold text-gray-900 dark:text-white" : "text-gray-600 dark:text-gray-300"}`}
                  >
                    <span
                      className={`shrink-0 rounded-full ${item.dataKey === "total" ? "h-1 w-4" : "h-0.5 w-3"}`}
                      style={{ backgroundColor: item.color }}
                    />
                    {item.label}
                  </button>
                );
              },
            )}
          </div>

          <div className="mt-3 h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height={260} minWidth={0}>
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                onClick={(state) => {
                  const idx = Number((state as { activeTooltipIndex?: number | string } | null)?.activeTooltipIndex);
                  if (Number.isInteger(idx) && rows[idx]) setPicked(rows[idx].key);
                }}
                style={{ cursor: "pointer" }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis
                  dataKey="key"
                  tickFormatter={(k: string) => monthLabel(k)}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#9ca3af", fontWeight: 500 }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#9ca3af" }}
                  tickFormatter={compact}
                  width={44}
                />
                <ReferenceLine x={selectedKey} stroke="rgba(148,163,184,0.5)" strokeDasharray="4 4" />
                <Tooltip
                  cursor={{ stroke: "rgba(148,163,184,0.4)" }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const key = (payload[0].payload as { key: string }).key;
                    const row = rows.find((r) => r.key === key);
                    if (!row) return null;
                    const lines = row.balances
                      .filter((b) => b.closing !== null && !hidden.has(`a_${b.account.id}`))
                      .sort((a, b) => (b.closing ?? 0) - (a.closing ?? 0));
                    return (
                      <div className="min-w-[200px] rounded-lg border border-gray-200 bg-white p-3 text-xs shadow-lg dark:border-gray-700 dark:bg-gray-900">
                        <p className="mb-1.5 font-semibold text-gray-900 dark:text-white">
                          {monthLabel(row.key, "MMMM yyyy")}
                          {row.key === month ? " · today" : ""}
                        </p>
                        <div className="flex items-center justify-between gap-6 font-semibold">
                          <span className="inline-flex items-center gap-1.5 text-gray-900 dark:text-white">
                            <span className="h-1 w-3 rounded-full" style={{ backgroundColor: TOTAL_COLOR }} />
                            Total
                          </span>
                          <span className="text-gray-900 tabular-nums dark:text-white">
                            {row.total === null ? "No balance" : formatCurrency(Math.round(row.total))}
                          </span>
                        </div>
                        {lines.length > 0 && (
                          <div className="mt-1.5 space-y-1 border-t border-gray-100 pt-1.5 dark:border-gray-800">
                            {lines.map((b) => (
                              <div key={b.account.id} className="flex items-center justify-between gap-6">
                                <span className="inline-flex min-w-0 items-center gap-1.5 text-gray-500 dark:text-gray-400">
                                  <span
                                    className="h-0.5 w-3 shrink-0 rounded-full"
                                    style={{ backgroundColor: colorOf(b.account.id) }}
                                  />
                                  <span className="truncate">{b.account.name}</span>
                                </span>
                                <span className="text-gray-900 tabular-nums dark:text-white">
                                  {formatCurrency(Math.round(b.closing ?? 0))}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        {row.total !== null && row.knownCount < accounts.length && (
                          <p className="mt-1.5 text-gray-400">
                            {row.knownCount} of {plural(accounts.length, "account")}
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                {charted.map((c) =>
                  hidden.has(c.dataKey) ? null : (
                    <Line
                      key={c.dataKey}
                      type="monotone"
                      dataKey={c.dataKey}
                      stroke={c.color}
                      strokeWidth={1.75}
                      dot={false}
                      activeDot={{ r: 3.5 }}
                      isAnimationActive={false}
                    />
                  ),
                )}
                {!hidden.has("total") && (
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke={TOTAL_COLOR}
                    strokeWidth={3}
                    dot={{ r: 3, fill: TOTAL_COLOR, strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Month chips: keyboard- and touch-friendly way to pick a month */}
          <div role="group" aria-label="Select month" className="mt-3 flex flex-wrap gap-1.5">
            {rows.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={r.key === selectedKey}
                onClick={() => setPicked(r.key)}
                className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  r.key === selectedKey
                    ? "bg-primary-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>

          {/* Breakdown for the selected month */}
          <div className="mt-5 border-t border-gray-100 pt-4 dark:border-gray-800">
            <div className="mb-2 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
              <span>Accounts in {format(parseISO(`${selectedKey}-01`), "MMMM")}</span>
              {selected && selected.knownCount < accounts.length && (
                <span>
                  {selected.knownCount} of {plural(accounts.length, "account")} have a balance
                </span>
              )}
            </div>
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {breakdown.map(({ account, closing }) => {
                const share =
                  closing !== null && selected?.total ? Math.max(0, (closing / selected.total) * 100) : null;
                const body = (
                  <>
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: colorOf(account.id) ?? "transparent" }}
                      />
                      <BankLogo name={account.bank} size={24} />
                      <span className="truncate text-sm font-medium text-gray-900 dark:text-white">{account.name}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      {share !== null && (
                        <span className="hidden text-xs text-gray-400 tabular-nums sm:inline">{share.toFixed(0)}%</span>
                      )}
                      <span
                        className={`text-sm tabular-nums ${
                          closing === null
                            ? "text-gray-400"
                            : "font-semibold text-gray-900 dark:text-white"
                        }`}
                      >
                        {closing === null ? "No balance" : formatCurrency(Math.round(closing))}
                      </span>
                    </span>
                  </>
                );
                return (
                  <li key={account.id}>
                    {onSelectAccount ? (
                      <button
                        type="button"
                        onClick={() => onSelectAccount(account)}
                        className="-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60"
                      >
                        {body}
                      </button>
                    ) : (
                      <div className="flex items-center justify-between gap-3 py-2.5">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </section>
  );
};
