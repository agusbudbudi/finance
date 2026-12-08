import { ArrowRight, CheckCircle2, History, TrendingDown } from "lucide-react";
import { BankLogo } from "../common/BankLogo";
import { Checkbox } from "../common/Checkbox";
import { StatusBadge } from "../common/StatusBadge";
import { formatCurrency } from "../../utils/formatters";
import { CategoryIllustration, getCategoryColor } from "../simple-mode/CategoryIllustration";

/**
 * "See Fidom in action": the same markup and classes as the real screens (pacing card, budget
 * allocations, import rows), filled with dummy data. They are copied, not imported, because the
 * real ones read the stores and switch layout on viewport width, not on the card's width.
 */
export const panelCard = "rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900";

export const SummaryPreview = () => (
  <section aria-hidden="true" className={`${panelCard} flex flex-col gap-4 p-4`}>
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Safe to spend today</span>
        <span className="inline-flex items-center gap-1 text-[12px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
          <TrendingDown className="h-3.5 w-3.5" />
          -8% vs Nov
        </span>
      </div>
      <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">
        {formatCurrency(312000)}/day
      </p>
      <p className="mt-1 text-[12px] text-gray-500 dark:text-gray-400">11 days left in December</p>
    </div>
    <div className="flex flex-col gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Budget utilization</span>
          <span className="text-lg font-bold tabular-nums text-gray-900 dark:text-white">68.4%</span>
        </div>
        <StatusBadge size="sm" tone="success">On track</StatusBadge>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
        <div className="h-full rounded-full bg-primary-500" style={{ width: "68.4%" }} />
      </div>
      <div className="flex items-center justify-between gap-2 text-[12px] text-gray-400 tabular-nums">
        <span>{formatCurrency(8200000)} of {formatCurrency(12000000)}</span>
        <span>{formatCurrency(3800000)} left</span>
      </div>
    </div>
  </section>
);

export const BudgetPreview = () => (
  <section aria-hidden="true" className={`${panelCard} flex flex-col p-4`}>
    <div className="flex items-center justify-between gap-2">
      <div>
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Budget allocations</h3>
        <p className="mt-0.5 text-[12px] text-gray-500 dark:text-gray-400">
          3 planned limits · {formatCurrency(6000000)} total
        </p>
      </div>
      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary-600 dark:text-primary-400">
        Budget
        <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </div>
    <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
      {[
        { name: "Food & Beverage", spent: 1320000, amount: 3000000 },
        { name: "Transportation", spent: 920000, amount: 1000000 },
        { name: "Shopping", spent: 2150000, amount: 2000000 },
      ].map((b) => {
        const pct = (b.spent / b.amount) * 100;
        const isOver = pct > 100;
        const color = getCategoryColor(b.name);
        return (
          <li key={b.name} className="flex flex-col gap-1.5 py-2.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
                <span className="truncate font-medium text-gray-900 dark:text-white">{b.name}</span>
              </div>
              <div className="flex shrink-0 items-baseline gap-1.5 text-right tabular-nums">
                <span className={`font-semibold ${isOver ? "text-rose-600 dark:text-rose-400" : "text-gray-900 dark:text-white"}`}>
                  {formatCurrency(b.spent)}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className={`h-full rounded-full ${isOver ? "bg-rose-500" : pct >= 85 ? "bg-amber-500" : ""}`}
                  style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: isOver || pct >= 85 ? undefined : color }}
                />
              </div>
              <span
                className={`w-11 shrink-0 text-right text-[12px] font-semibold tabular-nums ${isOver ? "text-rose-600 dark:text-rose-400" : "text-gray-500 dark:text-gray-400"}`}
              >
                {pct.toFixed(0)}%
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  </section>
);

export const ImportPreview = () => (
  <section aria-hidden="true" className={`${panelCard} overflow-hidden`}>
    <div className="flex items-center gap-2.5 border-b border-gray-100 px-3 py-2.5 dark:border-gray-800">
      <BankLogo name="Jago" size={22} />
      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900 dark:text-white">Jago, December</p>
      <StatusBadge tone="success" size="sm">
        <CheckCircle2 className="h-3 w-3" />
        Balances match
      </StatusBadge>
    </div>
    <ul className="divide-y divide-gray-100 dark:divide-gray-800">
      {[
        { name: "Kopi pagi", category: "Food & Beverage", meta: "Mon, 8 Dec · Main · QRIS", amount: 28000, dup: false },
        { name: "Ojek online", category: "Transportation", meta: "Mon, 8 Dec · Main · Transfer", amount: 16500, dup: true },
      ].map((r) => (
        <li
          key={r.name}
          className={`flex items-center gap-2.5 px-3 py-2.5 ${r.dup ? "bg-sky-50/60 dark:bg-sky-900/10" : ""}`}
        >
          <span className="pointer-events-none shrink-0">
            <Checkbox checked={!r.dup} onChange={() => {}} ariaLabel={`Include ${r.name}`} />
          </span>
          <CategoryIllustration category={r.category} size={36} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white">
              <span className="truncate">{r.name}</span>
              {r.dup && (
                <StatusBadge size="sm" tone="info">
                  <History className="h-3 w-3" />
                  Already imported
                </StatusBadge>
              )}
            </p>
            <p className="truncate text-[12px] text-gray-500">{r.meta}</p>
          </div>
          <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-gray-900 dark:text-white">
            − {formatCurrency(r.amount)}
          </span>
        </li>
      ))}
    </ul>
  </section>
);
