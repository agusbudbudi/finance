import { useMemo } from "react";
import { FileSpreadsheet, Info, Plus } from "lucide-react";
import { format, parseISO } from "date-fns";
import { MonthSelector } from "../common/MonthSelector";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { useSimpleBudgetStore } from "../../stores/useSimpleBudgetStore";
import { getCategoryColor } from "./CategoryIllustration";

const DAILY_LIMIT = 500000;
const SWITCHING_OUT = "Switching Out";

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

interface ExpenseOverviewProps {
  month: string; // YYYY-MM
  onMonthChange: (month: string) => void;
  onAddClick: () => void;
  onBulkUploadClick: () => void;
}

export const ExpenseOverview = ({
  month,
  onMonthChange,
  onAddClick,
  onBulkUploadClick,
}: ExpenseOverviewProps) => {
  const { transactions, filters, applyFilters } = useSimpleTransactionStore();
  const { budgets } = useSimpleBudgetStore();

  const monthDate = parseISO(`${month}-01`);
  const monthName = format(monthDate, "MMMM");
  const today = format(new Date(), "yyyy-MM-dd");

  const stats = useMemo(() => {
    const isExpense = (t: { type?: string }) => (t.type || "expense") === "expense";

    const todayTxs = transactions.filter((t) => t.date === today && isExpense(t) && applyFilters(t));
    const todayTotal = todayTxs.reduce((s, t) => s + t.amount, 0);

    const monthTxs = transactions.filter((t) => t.date.startsWith(month) && isExpense(t) && applyFilters(t));
    const switchingTxs = monthTxs.filter((t) => t.subCategory === SWITCHING_OUT);
    const switchingTotal = switchingTxs.reduce((s, t) => s + t.amount, 0);
    const gross = monthTxs.reduce((s, t) => s + t.amount, 0);
    const pure = gross - switchingTotal;
    const pureCount = monthTxs.length - switchingTxs.length;
    const ccTotal = monthTxs
      .filter((t) => t.fromCC && t.subCategory !== SWITCHING_OUT)
      .reduce((s, t) => s + t.amount, 0);

    // Category breakdown of pure spending
    const byCat = new Map<string, number>();
    monthTxs
      .filter((t) => t.subCategory !== SWITCHING_OUT)
      .forEach((t) => byCat.set(t.category || "Other", (byCat.get(t.category || "Other") || 0) + t.amount));
    const sorted = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 4).map(([name, amount], i) => ({ name, amount, color: getCategoryColor(name, "expense") }));
    const rest = sorted.slice(4).reduce((s, [, a]) => s + a, 0);
    const categories = rest > 0 ? [...top, { name: "Other", amount: rest, color: "#CBD5E1" }] : top;

    // Budget (same matching rule as the Budget page)
    const budgetTotal = budgets.reduce((s, b) => s + b.amount, 0);
    const budgetSpent = budgets.reduce(
      (s, b) =>
        s +
        transactions
          .filter(
            (t) =>
              isExpense(t) &&
              t.date.startsWith(month) &&
              t.category === b.category &&
              t.subCategory === b.subCategory,
          )
          .reduce((x, t) => x + t.amount, 0),
      0,
    );

    return {
      todayTotal,
      todayCount: todayTxs.length,
      pure,
      gross,
      pureCount,
      dailyAvg: Math.round(pure / 30),
      switchingTotal,
      switchingCount: switchingTxs.length,
      ccTotal,
      categories,
      budgetTotal,
      budgetSpent,
    };
  }, [transactions, budgets, applyFilters, filters, month, today]);

  const budgetPct = stats.budgetTotal > 0 ? Math.min((stats.budgetSpent / stats.budgetTotal) * 100, 100) : 0;
  const budgetLeft = stats.budgetTotal - stats.budgetSpent;
  const highToday = stats.todayTotal > DAILY_LIMIT;
  const todayPct = Math.min((stats.todayTotal / DAILY_LIMIT) * 100, 100);

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Expenses</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Everything you spent, day by day.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSelector value={month} onChange={onMonthChange} />
          <button
            type="button"
            onClick={onBulkUploadClick}
            className="hidden h-11 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 md:flex dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Import
          </button>
          <button
            type="button"
            onClick={onAddClick}
            className="hidden h-11 items-center gap-2 rounded-lg bg-primary-500 px-4 text-sm font-semibold text-white hover:bg-primary-600 md:flex"
          >
            <Plus className="h-4 w-4" />
            Add expense
          </button>
        </div>
      </header>

      {/* Summary card */}
      <section
        aria-label={`${monthName} summary`}
        className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 md:grid-cols-2 md:gap-8 md:p-6 dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Spent in {monthName}</span>
            <span className="text-3xl font-bold tracking-tight text-gray-900 md:text-4xl dark:text-white">
              {rp(stats.pure)}
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {stats.pureCount} transactions · {rp(stats.dailyAvg)}/day avg · Gross {rp(stats.gross)}
            </span>
          </div>

          {/* Today */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-sm">
              <span className="text-gray-500 dark:text-gray-400">
                Today <strong className="font-semibold text-gray-900 dark:text-white">{rp(stats.todayTotal)}</strong>
                {" "}· {stats.todayCount} transactions
              </span>
              <span
                className={`rounded px-2 py-0.5 text-xs font-semibold ${
                  stats.todayTotal === 0
                    ? "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                    : highToday
                      ? "bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-300"
                      : "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
                }`}
              >
                {stats.todayTotal === 0 ? "No activity" : highToday ? "High spending today" : "Normal pacing"}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
              <div
                className={`h-full rounded-full ${highToday ? "bg-rose-500" : "bg-amber-500"}`}
                style={{ width: `${todayPct}%` }}
              />
            </div>
            <span className="text-xs text-gray-400">Daily limit Rp 500k</span>
          </div>

          {/* Budget */}
          {stats.budgetTotal > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
                <span className="text-gray-500 dark:text-gray-400">Budget {rp(stats.budgetTotal)}</span>
                <span
                  className={`font-semibold ${budgetLeft < 0 ? "text-rose-600 dark:text-rose-400" : "text-gray-900 dark:text-white"}`}
                >
                  {budgetLeft < 0 ? `${rp(-budgetLeft)} over` : `${rp(budgetLeft)} left`}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className={`h-full rounded-full ${budgetLeft < 0 ? "bg-rose-500" : "bg-primary-500"}`}
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Where it went */}
        <div className="flex flex-col gap-3">
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Where it went</span>
          {stats.categories.length === 0 ? (
            <p className="text-sm text-gray-400">No spending recorded this month yet.</p>
          ) : (
            <>
              <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                {stats.categories.map((c) => (
                  <div
                    key={c.name}
                    style={{ backgroundColor: c.color, width: `${(c.amount / stats.pure) * 100}%` }}
                    title={`${c.name}: ${rp(c.amount)}`}
                  />
                ))}
              </div>
              <ul className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {stats.categories.map((c) => (
                  <li key={c.name} className="flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: c.color }} />
                    <span className="flex-1 truncate text-gray-700 dark:text-gray-300">{c.name}</span>
                    <span className="font-semibold text-gray-900 dark:text-white">{rp(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {stats.ccTotal > 0 && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Paid with credit card: <strong className="font-semibold text-purple-600 dark:text-purple-400">{rp(stats.ccTotal)}</strong>
            </p>
          )}
        </div>

        {/* Switching out */}
        <div className="flex items-start gap-2.5 rounded-md bg-gray-50 px-3.5 py-3 text-sm text-gray-600 md:col-span-2 dark:bg-gray-800/60 dark:text-gray-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
          <span>
            <strong className="font-semibold text-gray-900 dark:text-white">{rp(stats.switchingTotal)}</strong> moved to
            savings &amp; investments ({stats.switchingCount} transfers, "Switching Out") — not counted as spending.
          </span>
        </div>
      </section>

      {/* Mobile actions */}
      <div className="fixed inset-x-0 bottom-0 z-50 flex gap-2 border-t border-gray-100 bg-white/90 p-4 backdrop-blur md:hidden dark:border-gray-900 dark:bg-gray-950/90">
        <button
          type="button"
          onClick={onAddClick}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
        >
          <Plus className="h-5 w-5" />
          Add expense
        </button>
        <button
          type="button"
          onClick={onBulkUploadClick}
          aria-label="Bulk import"
          className="flex h-12 items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 text-sm font-semibold text-gray-700 dark:border-gray-800 dark:text-gray-200"
        >
          <FileSpreadsheet className="h-5 w-5" />
          Import
        </button>
      </div>
    </div>
  );
};
