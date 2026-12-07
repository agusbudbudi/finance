import { useMemo } from "react";
import { FileText, Info, Plus } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { MonthSelector } from "../common/MonthSelector";
import { getCategoryColor } from "./CategoryIllustration";
import { BankLogo } from "../common/BankLogo";
import { EmptyState } from "../common/EmptyState";
import { MobileActionBar, PageHeader } from "../common/layout";
import { headerActionClass } from "../common/Button";
import { isNotCounted } from "../../utils/simpleFlows";
import { plural } from "../../utils/plural";
import { IncomeArt } from "../dashboard/HeroArt";
import { previousMonth } from "../../utils/monthCompare";
import { CategoryChange, VsLastMonth } from "./VsLastMonth";

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

interface IncomeOverviewProps {
  month: string; // YYYY-MM
  onMonthChange: (month: string) => void;
  onAddClick: () => void;
  onImportClick?: () => void;
}

export const IncomeOverview = ({ month, onMonthChange, onAddClick, onImportClick }: IncomeOverviewProps) => {
  const { transactions, filters, applyFilters } = useSimpleTransactionStore();
  const monthName = format(parseISO(`${month}-01`), "MMMM");
  const prevMonth = previousMonth(month);
  const prevMonthName = format(parseISO(`${prevMonth}-01`), "MMMM");

  const stats = useMemo(() => {
    const isIncome = (t: { type?: string }) => t.type === "income";

    // Transfers, loans and Switching In aren't income, same as the month total.
    const monthTxs = transactions.filter((t) => t.date.startsWith(month) && isIncome(t) && applyFilters(t));
    const switchingTxs = monthTxs.filter((t) => isNotCounted(t));
    const switchingTotal = switchingTxs.reduce((s, t) => s + t.amount, 0);
    const gross = monthTxs.reduce((s, t) => s + t.amount, 0);
    const pure = gross - switchingTotal;
    const pureTxs = monthTxs.filter((t) => !isNotCounted(t));

    const prevTxs = transactions.filter(
      (t) => t.date.startsWith(prevMonth) && isIncome(t) && applyFilters(t) && !isNotCounted(t),
    );
    const prevTotal = prevTxs.reduce((s, t) => s + t.amount, 0);

    const sum = (txs: typeof pureTxs, key: (t: (typeof pureTxs)[number]) => string) => {
      const m = new Map<string, number>();
      txs.forEach((t) => m.set(key(t), (m.get(key(t)) || 0) + t.amount));
      return m;
    };
    const group = (key: (t: (typeof pureTxs)[number]) => string) => {
      const m = sum(pureTxs, key);
      const prevM = sum(prevTxs, key);
      const sorted = [...m.entries()].sort((a, b) => b[1] - a[1]);
      const top = sorted
        .slice(0, 4)
        .map(([name, amount]) => ({ name, amount, prev: prevM.get(name) || 0, color: getCategoryColor(name, "income") }));
      const topNames = new Set(top.map((c) => c.name));
      const rest = sorted.slice(4).reduce((s, [, a]) => s + a, 0);
      const restPrev = [...prevM.entries()].filter(([n]) => !topNames.has(n)).reduce((s, [, a]) => s + a, 0);
      return rest > 0 ? [...top, { name: "Other", amount: rest, prev: restPrev, color: "#CBD5E1" }] : top;
    };

    return {
      prevTotal,
      pure,
      gross,
      pureCount: pureTxs.length,
      dailyAvg: Math.round(pure / 30),
      switchingTotal,
      switchingCount: switchingTxs.length,
      categories: group((t) => t.category || "Other"),
      banks: group((t) => t.toBank || "Unknown"),
    };
    // `filters` is listed on purpose: applyFilters reads it from the store, so changes must recompute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, applyFilters, filters, month, prevMonth]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Income"
        description="Money coming in, day by day."
        actions={
          <>
            <MonthSelector value={month} onChange={onMonthChange} />
          {onImportClick && (
            <button
              type="button"
              onClick={onImportClick}
              className={headerActionClass("secondary")}
            >
              <FileText className="h-4 w-4" />
              Import statement
            </button>
          )}
          <button
            type="button"
            onClick={onAddClick}
            className={headerActionClass()}
          >
            <Plus className="h-4 w-4" />
            Add income
          </button>
          </>
        }
      />

      <section
        aria-label={`${monthName} income summary`}
        className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <IncomeArt size={52} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Earned in {monthName}</span>
              <span className="text-3xl font-bold tracking-tight text-emerald-600 tabular-nums md:text-4xl dark:text-emerald-400">
                {rp(stats.pure)}
              </span>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {stats.pureCount} records · {rp(stats.dailyAvg)}/day avg · Gross {rp(stats.gross)}
              </span>
            </div>
          </div>

          <VsLastMonth current={stats.pure} previous={stats.prevTotal} prevMonthName={prevMonthName} goodWhen="up" />

          {stats.banks.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Deposited to</span>
              <ul className="flex flex-wrap gap-1.5">
                {stats.banks.map((b) => (
                  <li
                    key={b.name}
                    className="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                  >
                    <BankLogo name={b.name} size={16} />
                    {b.name} <strong className="font-semibold text-gray-900 dark:text-white">{rp(b.amount)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Where it came from</span>
          {stats.categories.length === 0 ? (
            <EmptyState size="sm" illustration="income" title="No income yet" description="Income you record this month shows up here." className="!py-2" />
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
                    <CategoryChange current={c.amount} previous={c.prev} goodWhen="up" />
                    <span className="font-semibold text-gray-900 dark:text-white">{rp(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="flex items-start gap-2.5 rounded-md bg-gray-50 px-3.5 py-3 text-sm text-gray-600 md:col-span-2 dark:bg-gray-800/60 dark:text-gray-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
          <span>
            <strong className="font-semibold text-gray-900 dark:text-white">{rp(stats.switchingTotal)}</strong> came back
            from transfers, reimbursements or loans ({plural(stats.switchingCount, "record")}, "Switching In", Account Transfer &amp; Loan), not counted as income.
          </span>
        </div>
      </section>

      {/* Mobile action */}
      <MobileActionBar>
        <button
          type="button"
          onClick={onAddClick}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
        >
          <Plus className="h-5 w-5" />
          Add income
        </button>
        {onImportClick && (
          <button
            type="button"
            onClick={onImportClick}
            aria-label="Import statement"
            className="flex h-12 items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 text-sm font-semibold text-gray-700 dark:border-gray-800 dark:text-gray-200"
          >
            <FileText className="h-5 w-5" />
            Import
          </button>
        )}
      </MobileActionBar>
    </div>
  );
};
