import { useMemo } from "react";
import { FileText, Info, Plus } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { MonthSelector } from "../common/MonthSelector";
import { getCategoryColor } from "./CategoryIllustration";
import { BankLogo } from "../common/BankLogo";

const SWITCHING_IN = "Switching In";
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
  const today = format(new Date(), "yyyy-MM-dd");

  const stats = useMemo(() => {
    const isIncome = (t: { type?: string }) => t.type === "income";

    const todayTxs = transactions.filter((t) => t.date === today && isIncome(t) && applyFilters(t));
    const todayTotal = todayTxs.reduce((s, t) => s + t.amount, 0);

    const monthTxs = transactions.filter((t) => t.date.startsWith(month) && isIncome(t) && applyFilters(t));
    const switchingTxs = monthTxs.filter((t) => t.subCategory === SWITCHING_IN);
    const switchingTotal = switchingTxs.reduce((s, t) => s + t.amount, 0);
    const gross = monthTxs.reduce((s, t) => s + t.amount, 0);
    const pure = gross - switchingTotal;
    const pureTxs = monthTxs.filter((t) => t.subCategory !== SWITCHING_IN);

    const group = (key: (t: (typeof pureTxs)[number]) => string) => {
      const m = new Map<string, number>();
      pureTxs.forEach((t) => m.set(key(t), (m.get(key(t)) || 0) + t.amount));
      const sorted = [...m.entries()].sort((a, b) => b[1] - a[1]);
      const top = sorted.slice(0, 4).map(([name, amount], i) => ({ name, amount, color: getCategoryColor(name, "income") }));
      const rest = sorted.slice(4).reduce((s, [, a]) => s + a, 0);
      return rest > 0 ? [...top, { name: "Other", amount: rest, color: "#CBD5E1" }] : top;
    };

    return {
      todayTotal,
      todayCount: todayTxs.length,
      pure,
      gross,
      pureCount: pureTxs.length,
      dailyAvg: Math.round(pure / 30),
      switchingTotal,
      switchingCount: switchingTxs.length,
      categories: group((t) => t.category || "Other"),
      banks: group((t) => t.toBank || "Unknown"),
    };
  }, [transactions, applyFilters, filters, month, today]);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Income</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Money coming in, day by day.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSelector value={month} onChange={onMonthChange} />
          {onImportClick && (
            <button
              type="button"
              onClick={onImportClick}
              className="hidden h-11 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 md:flex dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              <FileText className="h-4 w-4" />
              Import statement
            </button>
          )}
          <button
            type="button"
            onClick={onAddClick}
            className="hidden h-11 items-center gap-2 rounded-lg bg-primary-500 px-4 text-sm font-semibold text-white hover:bg-primary-600 md:flex"
          >
            <Plus className="h-4 w-4" />
            Add income
          </button>
        </div>
      </header>

      <section
        aria-label={`${monthName} income summary`}
        className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 md:grid-cols-2 md:gap-8 md:p-6 dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Earned in {monthName}</span>
            <span className="text-3xl font-bold tracking-tight text-emerald-600 md:text-4xl dark:text-emerald-400">
              {rp(stats.pure)}
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {stats.pureCount} records · {rp(stats.dailyAvg)}/day avg · Gross {rp(stats.gross)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-sm">
            <span className="text-gray-500 dark:text-gray-400">
              Today <strong className="font-semibold text-gray-900 dark:text-white">{rp(stats.todayTotal)}</strong> ·{" "}
              {stats.todayCount} records
            </span>
            <span
              className={`rounded px-2 py-0.5 text-xs font-semibold ${
                stats.todayTotal > 0
                  ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
                  : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
              }`}
            >
              {stats.todayTotal > 0 ? "Active" : "No activity"}
            </span>
          </div>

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
            <p className="text-sm text-gray-400">No income recorded this month yet.</p>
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
        </div>

        <div className="flex items-start gap-2.5 rounded-md bg-gray-50 px-3.5 py-3 text-sm text-gray-600 md:col-span-2 dark:bg-gray-800/60 dark:text-gray-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
          <span>
            <strong className="font-semibold text-gray-900 dark:text-white">{rp(stats.switchingTotal)}</strong> came back
            from transfers or reimbursements ({stats.switchingCount} records, "Switching In") — not counted as income.
          </span>
        </div>
      </section>

      {/* Mobile action */}
      <div className="fixed inset-x-0 bottom-0 z-50 flex gap-2 border-t border-gray-100 bg-white/90 p-4 backdrop-blur md:hidden dark:border-gray-900 dark:bg-gray-950/90">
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
      </div>
    </div>
  );
};
