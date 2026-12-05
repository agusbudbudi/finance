import { useMemo } from "react";
import { FileSpreadsheet, Info, Plus } from "lucide-react";
import { format, parseISO } from "date-fns";
import { MonthSelector } from "../common/MonthSelector";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { useSimpleBudgetStore } from "../../stores/useSimpleBudgetStore";
import { getCategoryColor } from "./CategoryIllustration";
import { EmptyState } from "../common/EmptyState";
import { MobileActionBar, PageHeader } from "../common/layout";
import { plural } from "../../utils/plural";
import { headerActionClass } from "../common/Button";
import { StatusBadge } from "../common/StatusBadge";
import { isNotCounted } from "../../utils/simpleFlows";
import { spentAcrossBudgets } from "../../utils/simpleBudget";
import { SpendingArt } from "../dashboard/HeroArt";

const DAILY_LIMIT = 500000;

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

    // Transfers, Switching Out and card bill payments aren't spending, same as the month total.
    const todayTxs = transactions.filter((t) => t.date === today && isExpense(t) && applyFilters(t) && !isNotCounted(t));
    const todayTotal = todayTxs.reduce((s, t) => s + t.amount, 0);

    const monthTxs = transactions.filter((t) => t.date.startsWith(month) && isExpense(t) && applyFilters(t));
    const switchingTxs = monthTxs.filter((t) => isNotCounted(t));
    const switchingTotal = switchingTxs.reduce((s, t) => s + t.amount, 0);
    const gross = monthTxs.reduce((s, t) => s + t.amount, 0);
    const pure = gross - switchingTotal;
    const pureCount = monthTxs.length - switchingTxs.length;
    const ccTotal = monthTxs
      .filter((t) => t.fromCC && !isNotCounted(t))
      .reduce((s, t) => s + t.amount, 0);

    // Category breakdown of pure spending
    const byCat = new Map<string, number>();
    monthTxs
      .filter((t) => !isNotCounted(t))
      .forEach((t) => byCat.set(t.category || "Other", (byCat.get(t.category || "Other") || 0) + t.amount));
    const sorted = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 4).map(([name, amount]) => ({ name, amount, color: getCategoryColor(name, "expense") }));
    const rest = sorted.slice(4).reduce((s, [, a]) => s + a, 0);
    const categories = rest > 0 ? [...top, { name: "Other", amount: rest, color: "#CBD5E1" }] : top;

    // Budget (same matching rule as the Budget page)
    const budgetTotal = budgets.reduce((s, b) => s + b.amount, 0);
    const budgetSpent = spentAcrossBudgets(budgets, transactions, month);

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
    // `filters` is listed on purpose: applyFilters reads it from the store, so changes must recompute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, budgets, applyFilters, filters, month, today]);

  const budgetPct = stats.budgetTotal > 0 ? Math.min((stats.budgetSpent / stats.budgetTotal) * 100, 100) : 0;
  const budgetLeft = stats.budgetTotal - stats.budgetSpent;
  const highToday = stats.todayTotal > DAILY_LIMIT;
  const todayPct = Math.min((stats.todayTotal / DAILY_LIMIT) * 100, 100);

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <PageHeader
        title="Spending"
        description="Everything you spent, day by day."
        actions={
          <>
            <MonthSelector value={month} onChange={onMonthChange} />
          <button
            type="button"
            onClick={onBulkUploadClick}
            className={headerActionClass("secondary")}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Import
          </button>
          <button
            type="button"
            onClick={onAddClick}
            className={headerActionClass()}
          >
            <Plus className="h-4 w-4" />
            Add expense
          </button>
          </>
        }
      />

      {/* Summary card */}
      <section
        aria-label={`${monthName} summary`}
        className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <SpendingArt size={52} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Spent in {monthName}</span>
              <span className="text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
                {rp(stats.pure)}
              </span>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {plural(stats.pureCount, "transaction")} · {rp(stats.dailyAvg)}/day avg · Gross {rp(stats.gross)}
              </span>
            </div>
          </div>

          {/* Today */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-sm">
              <span className="text-gray-500 dark:text-gray-400">
                Today <strong className="font-semibold text-gray-900 dark:text-white">{rp(stats.todayTotal)}</strong>
                {" "}· {plural(stats.todayCount, "transaction")}
              </span>
              <StatusBadge tone={stats.todayTotal === 0 ? "neutral" : highToday ? "danger" : "success"}>{stats.todayTotal === 0 ? "No activity" : highToday ? "High spending today" : "Normal pacing"}</StatusBadge>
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
            <EmptyState size="sm" illustration="transactions" title="No spending yet" description="Expenses you add this month show up here." className="!py-2" />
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
            savings, other accounts or loans ({plural(stats.switchingCount, "transfer")}, "Switching Out" &amp; Account Transfer) — not counted as spending.
          </span>
        </div>
      </section>

      {/* Mobile actions */}
      <MobileActionBar>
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
      </MobileActionBar>
    </div>
  );
};
