import { ReactNode, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, CreditCard, Info } from "lucide-react";
import { format, parseISO } from "date-fns";
import {
  PieChart as RePieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart as ReBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { useSimpleTransactionStore } from "../stores/useSimpleTransactionStore";
import { MonthSelector } from "../components/common/MonthSelector";
import { EmptyState } from "../components/common/EmptyState";
import { PageHeader } from "../components/common/layout";
import { SegmentedControl } from "../components/common/SegmentedControl";
import { plural } from "../utils/plural";
import { CreditCardArt, IncomeArt, SavingsArt, SpendingArt } from "../components/dashboard/HeroArt";
import { useUIStore } from "../stores/useUIStore";
import { isNotCounted } from "../utils/simpleFlows";

type Tab = "overview" | "income" | "spending" | "cc";
type Row = [string, number];

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const short = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} jt` : n >= 1000 ? `${Math.round(n / 1000)} rb` : `${n}`;

const sumBy = (txs: { amount: number }[]) => txs.reduce((s, t) => s + t.amount, 0);
const groupBy = <T extends { amount: number }>(txs: T[], key: (t: T) => string): Row[] =>
  Object.entries(
    txs.reduce(
      (acc, t) => {
        acc[key(t)] = (acc[key(t)] || 0) + t.amount;
        return acc;
      },
      {} as Record<string, number>,
    ),
  ).sort((a, b) => b[1] - a[1]);

export const SimpleSummaryPage = () => {
  const { transactions } = useSimpleTransactionStore();
  const selectedMonth = useUIStore((s) => s.simpleMonth);
  const setSelectedMonth = useUIStore((s) => s.setSimpleMonth);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const monthName = format(parseISO(`${selectedMonth}-01`), "MMMM");

  const s = useMemo(() => {
    const expenses = transactions.filter(
      (t) => (t.type || "expense") === "expense" && t.date.startsWith(selectedMonth),
    );
    const incomes = transactions.filter((t) => t.type === "income" && t.date.startsWith(selectedMonth));

    const switchingOut = expenses.filter((t) => isNotCounted(t));
    const switchingIn = incomes.filter((t) => isNotCounted(t));
    const totalSwitchingOut = sumBy(switchingOut);
    const totalSwitchingIn = sumBy(switchingIn);

    const totalExpense = sumBy(expenses);
    const totalPureExpense = totalExpense - totalSwitchingOut;
    const totalIncome = sumBy(incomes);
    const totalPureIncome = totalIncome - totalSwitchingIn;

    const cc = expenses.filter((t) => t.fromCC);
    const totalCCExpense = sumBy(cc);
    const totalPureCCExpense = totalCCExpense - sumBy(cc.filter((t) => isNotCounted(t)));

    const sub = (t: { category: string; subCategory: string }) => `${t.category} > ${t.subCategory}`;
    return {
      expenses,
      incomes,
      switchingOut,
      switchingIn,
      totalSwitchingOut,
      totalSwitchingIn,
      netSwitching: totalSwitchingOut - totalSwitchingIn,
      totalExpense,
      totalPureExpense,
      totalIncome,
      totalPureIncome,
      totalCCExpense,
      totalPureCCExpense,
      leftOver: totalPureIncome - totalPureExpense,
      expenseCats: groupBy(expenses, (t) => t.category),
      expenseSubs: groupBy(expenses, sub),
      incomeCats: groupBy(incomes, (t) => t.category),
      incomeSubs: groupBy(incomes, sub),
      pureIncomeSubs: groupBy(incomes.filter((t) => !isNotCounted(t)), sub),
      pureExpenseSubs: groupBy(expenses.filter((t) => !isNotCounted(t)), sub),
      ccCats: groupBy(cc, (t) => t.category),
      ccSubs: groupBy(cc, sub),
    };
  }, [transactions, selectedMonth]);

  const savingRate = s.totalPureIncome > 0 ? (s.leftOver / s.totalPureIncome) * 100 : null;

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "income", label: "Income" },
    { id: "spending", label: "Spending" },
    { id: "cc", label: "Credit card" },
  ];

  return (
    <div className="flex w-full flex-col gap-5 pb-20">
      {/* Header */}
      <PageHeader
        title="Summary"
        description={<>Financial overview for {monthName}.</>}
        actions={
          <>
            <MonthSelector value={selectedMonth} onChange={setSelectedMonth} />
          </>
        }
      />

      {/* Key numbers */}
      <section
        aria-label={`${monthName} key numbers`}
        className="grid grid-cols-1 divide-y divide-gray-100 rounded-lg border border-gray-100 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-900"
      >
        <Stat
          label={`Income in ${monthName}`}
          art={<IncomeArt size={44} />}
          value={rp(s.totalPureIncome)}
          valueClass="text-emerald-600 dark:text-emerald-400"
          lines={[`Gross ${rp(s.totalIncome)}`, `${plural(s.incomes.length, "entry", "entries")} · incl. ${plural(s.switchingIn.length, "reimbursement")}`]}
        />
        <Stat
          label={`Spending in ${monthName}`}
          art={<SpendingArt size={44} />}
          value={rp(s.totalPureExpense)}
          lines={[
            `${rp(Math.round(s.totalPureExpense / 30))}/day avg · Gross ${rp(s.totalExpense)}`,
            `${s.expenses.length - s.switchingOut.length} personal · ${s.expenses.length} total items`,
          ]}
        />
        <Stat
          label="Left over"
          art={<SavingsArt size={44} />}
          value={`${s.leftOver < 0 ? "− " : ""}${rp(Math.abs(s.leftOver))}`}
          valueClass={s.leftOver < 0 ? "text-rose-600 dark:text-rose-400" : "text-gray-900 dark:text-white"}
          lines={[
            savingRate === null ? "No income recorded yet" : `${savingRate.toFixed(0)}% of income kept`,
            "Income minus spending",
          ]}
        />
        <Stat
          label="Credit card usage"
          art={<CreditCardArt size={44} />}
          value={rp(s.totalCCExpense)}
          valueClass="text-purple-600 dark:text-purple-400"
          lines={[`Pure ${rp(s.totalPureCCExpense)}`, "Total spending placed on credit cards this month."]}
        />
      </section>

      {/* Reimbursement tracking */}
      <section
        aria-label="Reimbursement tracking"
        className="flex flex-col gap-4 rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="flex items-start gap-2">
          <div>
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Reimbursement tracking</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Money you paid out for others, lent or moved away ("Switching Out", Account Transfer) vs money that came back ("Switching In", Loan).
              Neither is counted as income or spending.
            </p>
          </div>
        </div>
        <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
          <FlowBox label="Switching out" value={rp(s.totalSwitchingOut)} sub={`${plural(s.switchingOut.length, "item")} paid`} />
          <ArrowRight className="hidden h-4 w-4 shrink-0 text-gray-300 md:block" aria-hidden="true" />
          <FlowBox label="Switching in" value={rp(s.totalSwitchingIn)} sub={`${plural(s.switchingIn.length, "item")} reimbursed`} />
          <span className="hidden text-gray-300 md:block" aria-hidden="true">=</span>
          <FlowBox
            label="Net balance"
            value={`${s.netSwitching > 0 ? "+ " : ""}${rp(s.netSwitching)}`}
            sub={s.netSwitching > 0 ? "Outstanding — still waiting to come back" : "Fully reimbursed"}
            tone={s.netSwitching > 0 ? "warn" : "ok"}
          />
        </div>
      </section>

      {/* Tabs */}
      <SegmentedControl
        mode="tabs"
        aria-label="Summary views"
        value={activeTab}
        onChange={setActiveTab}
        options={tabs.map((t) => ({ value: t.id, label: t.label }))}
      />

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <SummaryChart
            type="bar"
            title="Income distribution"
            description="Pure income by source detail (reimbursements and loans excluded)."
            data={s.pureIncomeSubs}
            palette={INCOME_COLORS}
          />
          <SummaryChart
            type="pie"
            title="Spending distribution"
            description="Pure spending by sub category (transfers and loans excluded)."
            data={s.pureExpenseSubs}
            palette={SPENDING_COLORS}
          />
        </div>
      )}

      {activeTab === "income" && (
        <Breakdown
          pureLabel={`${monthName} pure income`}
          pure={s.totalPureIncome}
          grossLabel="Gross income"
          gross={s.totalIncome}
          valueClass="text-emerald-600 dark:text-emerald-400"
          barClass="bg-emerald-500"
          cats={s.incomeCats}
          subs={s.incomeSubs}
          base={s.totalIncome}
          baseLabel="% of gross income"
        />
      )}

      {activeTab === "spending" && (
        <Breakdown
          pureLabel={`${monthName} pure spending`}
          pure={s.totalPureExpense}
          grossLabel="Gross spending"
          gross={s.totalExpense}
          valueClass="text-gray-900 dark:text-white"
          barClass="bg-amber-500"
          cats={s.expenseCats}
          subs={s.expenseSubs}
          base={s.totalPureIncome}
          baseLabel="% of income"
        />
      )}

      {activeTab === "cc" && (
        <Breakdown
          pureLabel={`${monthName} pure credit card spending`}
          pure={s.totalPureCCExpense}
          grossLabel="Gross credit card spending"
          gross={s.totalCCExpense}
          valueClass="text-purple-600 dark:text-purple-400"
          barClass="bg-purple-500"
          cats={s.ccCats}
          subs={s.ccSubs}
          base={s.totalPureIncome}
          baseLabel="% of income"
          icon={<CreditCard className="h-4 w-4 text-purple-500" />}
        />
      )}
    </div>
  );
};

/* ---------- Pieces ---------- */

const Stat = ({
  label,
  value,
  lines,
  art,
  valueClass = "text-gray-900 dark:text-white",
}: {
  label: string;
  value: string;
  lines: string[];
  art: ReactNode;
  valueClass?: string;
}) => (
  <div className="flex items-start gap-3.5 p-5">
    {art}
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</span>
      <span className={`truncate text-2xl font-bold tracking-tight tabular-nums ${valueClass}`}>{value}</span>
      {lines.map((l) => (
        <span key={l} className="text-xs text-gray-500 dark:text-gray-400">
          {l}
        </span>
      ))}
    </div>
  </div>
);

const FlowBox = ({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "warn" | "ok";
}) => (
  <div
    className={`flex flex-1 flex-col gap-0.5 rounded-md px-4 py-3 ${
      tone === "warn"
        ? "bg-rose-50 dark:bg-rose-900/20"
        : tone === "ok"
          ? "bg-sky-50 dark:bg-sky-900/20"
          : "bg-gray-50 dark:bg-gray-800/60"
    }`}
  >
    <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</span>
    <span
      className={`text-lg font-bold ${
        tone === "warn"
          ? "text-rose-600 dark:text-rose-400"
          : tone === "ok"
            ? "text-sky-700 dark:text-sky-300"
            : "text-gray-900 dark:text-white"
      }`}
    >
      {value}
    </span>
    <span className="text-xs text-gray-500 dark:text-gray-400">{sub}</span>
  </div>
);

const Breakdown = ({
  pureLabel,
  pure,
  grossLabel,
  gross,
  valueClass,
  barClass,
  cats,
  subs,
  base,
  baseLabel,
  icon,
}: {
  pureLabel: string;
  pure: number;
  grossLabel: string;
  gross: number;
  valueClass: string;
  barClass: string;
  cats: Row[];
  subs: Row[];
  base: number;
  baseLabel: string;
  icon?: ReactNode;
}) => (
  <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-end gap-x-10 gap-y-3 rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
      <div className="flex flex-col gap-1">
        <span className="flex items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400">
          {icon}
          {pureLabel}
        </span>
        <span className={`text-3xl font-bold tracking-tight ${valueClass}`}>{rp(pure)}</span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{grossLabel}</span>
        <span className="text-lg font-semibold text-gray-900 dark:text-white">{rp(gross)}</span>
      </div>
    </div>
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <SummaryTable title="By category" data={cats} base={base} baseLabel={baseLabel} barClass={barClass} />
      <SummaryTable title="By sub category" data={subs} isSubCategory base={base} baseLabel={baseLabel} barClass={barClass} />
    </div>
  </div>
);

const INCOME_COLORS = ["#059669", "#10b981", "#34d399", "#6ee7b7", "#a7f3d0", "#047857", "#065f46", "#14b8a6", "#2dd4bf", "#99f6e4", "#94a3b8"];
const SPENDING_COLORS = ["#3069fe", "#f59e0b", "#10b981", "#a855f7", "#f43f5e", "#06b6d4", "#f97316", "#84cc16", "#ec4899", "#6366f1", "#94a3b8"];

const tooltipStyle = {
  borderRadius: 8,
  border: "1px solid #e5e7eb",
  boxShadow: "0 4px 12px rgb(0 0 0 / 0.06)",
  padding: "8px 12px",
  fontSize: 12,
  fontWeight: 600,
};

const SummaryChart = ({
  title,
  description,
  data,
  palette,
  type = "pie",
}: {
  title: string;
  description?: string;
  data: Row[];
  palette: string[];
  type?: "pie" | "bar";
}) => {
  const all = data
    .filter(([label]) => !label.includes("Switching"))
    .map(([label, value]) => ({ name: label.split(" > ")[1] || label, value }));
  const total = all.reduce((sum, d) => sum + d.value, 0);
  const chartData = all.slice(0, 10);
  const rest = all.slice(10).reduce((sum, d) => sum + d.value, 0);
  if (rest > 0) chartData.push({ name: "Others", value: rest });

  return (
    <div className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white">{title}</h3>
      {description && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{description}</p>}

      {chartData.length === 0 ? (
        <EmptyState illustration="chart" title="No data for this period" description="Try another month." />
      ) : (
        <>
          <div className="relative mt-4 h-[280px] w-full">
            {type === "pie" ? (
              <>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xs text-gray-500 dark:text-gray-400">Total</span>
                  <span className="text-xl font-bold text-gray-900 dark:text-white">Rp {short(total)}</span>
                </div>
                <ResponsiveContainer width="100%" height="100%">
                  <RePieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={80}
                      outerRadius={112}
                      paddingAngle={1}
                      dataKey="value"
                      stroke="none"
                      animationDuration={800}
                    >
                      {chartData.map((_, i) => (
                        <Cell key={i} fill={palette[i % palette.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => rp(Number(v))} contentStyle={tooltipStyle} wrapperStyle={{ zIndex: 100 }} />
                  </RePieChart>
                </ResponsiveContainer>
              </>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ReBarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.25)" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#9ca3af" }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#9ca3af" }}
                    tickFormatter={(v) => short(Number(v))}
                    width={48}
                  />
                  <Tooltip cursor={{ fill: "rgba(148,163,184,0.1)" }} formatter={(v) => rp(Number(v))} contentStyle={tooltipStyle} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} animationDuration={800}>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={palette[i % palette.length]} />
                    ))}
                  </Bar>
                </ReBarChart>
              </ResponsiveContainer>
            )}
          </div>

          <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 border-t border-gray-100 pt-4 text-sm sm:grid-cols-2 dark:border-gray-800">
            {chartData.map((d, i) => (
              <li key={d.name} className="flex items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: palette[i % palette.length] }} />
                <span className="flex-1 truncate text-gray-700 dark:text-gray-300">{d.name}</span>
                <span className="text-xs text-gray-500">{total > 0 ? ((d.value / total) * 100).toFixed(0) : 0}%</span>
                <span className="font-semibold text-gray-900 dark:text-white">{rp(d.value)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

const SummaryTable = ({
  title,
  data,
  isSubCategory = false,
  base,
  baseLabel,
  barClass,
  itemsPerPage = 10,
}: {
  title: string;
  data: Row[];
  isSubCategory?: boolean;
  base: number;
  baseLabel: string;
  barClass: string;
  itemsPerPage?: number;
}) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(data.length / itemsPerPage));
  const current = Math.min(page, totalPages);
  const rows = data.slice((current - 1) * itemsPerPage, current * itemsPerPage);

  return (
    <section className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3 dark:border-gray-800">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h3>
        {base > 0 && <span className="text-xs text-gray-500">{baseLabel}</span>}
      </div>

      {data.length === 0 ? (
        <p className="flex items-center justify-center gap-2 px-5 py-12 text-sm text-gray-400">
          <Info className="h-4 w-4" />
          No data available for this period
        </p>
      ) : (
        <ul className="divide-y divide-gray-50 dark:divide-gray-800">
          {rows.map(([label, amount]) => {
            const [cat, sub] = label.split(" > ");
            const pct = base > 0 ? (amount / base) * 100 : null;
            const isSwitching = label.includes("Switching");
            return (
              <li key={label} className="flex flex-col gap-1.5 px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                      {isSubCategory ? sub : label}
                      {isSwitching && (
                        <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                          Not counted
                        </span>
                      )}
                    </p>
                    {isSubCategory && <p className="text-xs text-gray-500 dark:text-gray-400">{cat}</p>}
                  </div>
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">{rp(amount)}</span>
                  {pct !== null && <span className="w-14 text-right text-xs text-gray-500">{pct.toFixed(1)}%</span>}
                </div>
                {pct !== null && (
                  <div className="h-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    <div className={`h-full rounded-full ${isSwitching ? "bg-gray-300 dark:bg-gray-600" : barClass}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3 dark:border-gray-800">
          <span className="text-xs text-gray-500">
            Page {current} of {totalPages}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              aria-label="Previous page"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-30 dark:border-gray-800 dark:text-gray-300"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={current === totalPages}
              onClick={() => setPage(current + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-30 dark:border-gray-800 dark:text-gray-300"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
