import { useState } from "react";

/** One sub category's share of a category-wide budget. */
export interface BudgetSegment {
  name: string;
  amount: number;
  count: number;
  /** CSS color, e.g. var(--series-1). Follows the sub category, never its rank. */
  color: string;
}

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const pctOf = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

/**
 * Progress bar for a budget that covers a whole category: one segment per sub category,
 * a hover/focus tooltip (sub category, spent, % of the budget, transactions) and a legend.
 * Over budget, the bar fills completely and a tick marks where the limit is.
 */
export const BudgetBreakdownBar = ({
  segments,
  budget,
  budgetLabel = "budget",
}: {
  segments: BudgetSegment[];
  budget: number;
  /** What the percentages are of, e.g. "budget" or "total budget". */
  budgetLabel?: string;
}) => {
  const [active, setActive] = useState<number | null>(null);
  const spent = segments.reduce((s, x) => s + x.amount, 0);
  const scale = Math.max(budget, spent); // over budget: the bar is the total spent
  const widths = segments.map((s) => pctOf(s.amount, scale));
  const lefts = widths.map((_, i) => widths.slice(0, i).reduce((a, b) => a + b, 0));
  const limitAt = spent > budget && budget > 0 ? pctOf(budget, scale) : null;
  const shown = active !== null ? segments[active] : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative" onMouseLeave={() => setActive(null)}>
        {/* Visual layer: segments separated by a 2px surface gap; the track fills the rest. */}
        <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-full">
          {segments.map((s, i) => (
            <div
              key={s.name}
              className={`h-full shrink-0 transition-opacity ${active !== null && active !== i ? "opacity-40" : ""}`}
              style={{ width: `${widths[i]}%`, backgroundColor: s.color }}
            />
          ))}
          {spent < scale && <div className="h-full flex-1 bg-gray-100 dark:bg-gray-800" />}
        </div>

        {limitAt !== null && (
          <div
            className="pointer-events-none absolute -top-1 h-[18px] w-0.5 rounded-full bg-gray-900 dark:bg-white"
            style={{ left: `calc(${limitAt}% - 1px)` }}
            title="Budget limit"
          />
        )}

        {/* Hit layer: taller than the marks so small segments are easy to hover / tap. */}
        <div className="absolute inset-x-0 -top-2 h-[26px]">
          {segments.map((s, i) => (
            <button
              key={s.name}
              type="button"
              className="absolute top-0 h-full rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
              style={{ left: `${lefts[i]}%`, width: `${Math.max(widths[i], 1.5)}%` }}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={(e) => {
                e.stopPropagation(); // tapping a segment shows its tooltip, it doesn't open the row
                setActive((a) => (a === i ? null : i));
              }}
              aria-label={`${s.name}: ${rp(s.amount)}, ${pctOf(s.amount, budget).toFixed(0)}% of ${budgetLabel}, ${s.count} transactions`}
            />
          ))}
        </div>

        {shown && active !== null && (
          <div
            role="tooltip"
            className="pointer-events-none absolute bottom-full z-20 mb-3 w-max max-w-[240px] -translate-x-1/2 rounded-lg border border-gray-100 bg-white px-3 py-2 text-xs shadow-lg dark:border-gray-800 dark:bg-gray-900"
            style={{ left: `min(max(${lefts[active] + widths[active] / 2}%, 120px), calc(100% - 120px))` }}
          >
            <p className="flex items-center gap-1.5 font-semibold text-gray-900 dark:text-white">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: shown.color }} />
              {shown.name}
            </p>
            <p className="mt-1 text-gray-700 dark:text-gray-200">
              <span className="font-semibold">{rp(shown.amount)}</span>
              <span className="text-gray-500 dark:text-gray-400"> · {pctOf(shown.amount, budget).toFixed(0)}% of {budgetLabel}</span>
            </p>
            <p className="text-gray-500 dark:text-gray-400">
              {pctOf(shown.amount, spent).toFixed(0)}% of spending · {shown.count} {shown.count === 1 ? "transaction" : "transactions"}
            </p>
          </div>
        )}
      </div>

      {segments.length >= 2 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-500 dark:text-gray-400" aria-label="Spending by sub category">
          {segments.map((s, i) => (
            <li
              key={s.name}
              className={`flex items-center gap-1 ${active === i ? "text-gray-900 dark:text-white" : ""}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
            >
              <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.name} <span className="tabular-nums">{pctOf(s.amount, budget).toFixed(0)}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
