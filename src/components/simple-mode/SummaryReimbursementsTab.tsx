import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { ArrowRight, CheckCircle2, Info, Link2Off } from "lucide-react";
import type { SimpleTransaction } from "../../types/simpleTransaction";
import { formatCurrency } from "../../utils/formatters";
import { plural } from "../../utils/plural";
import { CategoryIllustration } from "./CategoryIllustration";
import { SegmentedControl } from "../common/SegmentedControl";
import { StatusBadge } from "../common/StatusBadge";
import { EmptyState } from "../common/EmptyState";

interface Props {
  switchingOut: SimpleTransaction[];
  switchingIn: SimpleTransaction[];
  totalOut: number;
  totalIn: number;
  net: number;
  onSelectTx: (tx: SimpleTransaction) => void;
}

type FilterMode = "all" | "unpaired" | "paired";

/**
 * Greedily pairs Switching Out and Switching In transactions with identical amounts
 * (preferring closest dates) so users can spot matched pairs vs what caused a non-zero net.
 */
const pairReimbursements = (
  outs: SimpleTransaction[],
  ins: SimpleTransaction[],
): Map<string, number> => {
  const pairById = new Map<string, number>();
  const sortedOuts = [...outs].sort((a, b) => a.date.localeCompare(b.date));
  const remainingIns = [...ins].sort((a, b) => a.date.localeCompare(b.date));

  let pairNum = 1;
  for (const out of sortedOuts) {
    const outTime = parseISO(out.date).getTime();
    let bestIdx = -1;
    let bestDist = Infinity;

    for (let i = 0; i < remainingIns.length; i++) {
      const candidate = remainingIns[i];
      if (candidate.amount !== out.amount) continue;
      const dist = Math.abs(parseISO(candidate.date).getTime() - outTime);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    if (bestIdx !== -1) {
      const matched = remainingIns.splice(bestIdx, 1)[0];
      pairById.set(out.id, pairNum);
      pairById.set(matched.id, pairNum);
      pairNum++;
    }
  }

  return pairById;
};

export const SummaryReimbursementsTab = ({
  switchingOut,
  switchingIn,
  totalOut,
  totalIn,
  net,
  onSelectTx,
}: Props) => {
  const [filter, setFilter] = useState<FilterMode>("all");

  const pairById = useMemo(
    () => pairReimbursements(switchingOut, switchingIn),
    [switchingOut, switchingIn],
  );

  const sortedOut = useMemo(
    () =>
      [...switchingOut].sort(
        (a, b) =>
          b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""),
      ),
    [switchingOut],
  );

  const sortedIn = useMemo(
    () =>
      [...switchingIn].sort(
        (a, b) =>
          b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""),
      ),
    [switchingIn],
  );

  const totalItems = switchingOut.length + switchingIn.length;
  const pairedIdsCount = pairById.size;
  const pairedCount = pairedIdsCount / 2;
  const unpairedCount = totalItems - pairedIdsCount;

  const filterRows = (rows: SimpleTransaction[]) => {
    if (filter === "unpaired") return rows.filter((t) => !pairById.has(t.id));
    if (filter === "paired") return rows.filter((t) => pairById.has(t.id));
    return rows;
  };

  const visibleOut = filterRows(sortedOut);
  const visibleIn = filterRows(sortedIn);

  if (totalItems === 0) {
    return (
      <section className="rounded-lg border border-gray-100 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
        <EmptyState
          illustration="wallet"
          title="No reimbursement or transfer items"
          description="Transactions under Switching Out/In, Account Transfer, or Loan for this month will appear here for easy pairing."
        />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Pairing Summary & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-100 bg-white px-5 py-4 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex items-start gap-2.5">
          {net === 0 && unpairedCount === 0 ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          )}
          <div>
            <p className="text-sm font-semibold text-gray-900 dark:text-white">
              {net === 0
                ? "Net balance is Rp 0 — outflows and inflows balance out"
                : net > 0
                  ? `${formatCurrency(net)} more went out than came back`
                  : `${formatCurrency(Math.abs(net))} more came back than went out`}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {plural(pairedCount, "exact-amount pair")} matched ·{" "}
              {unpairedCount === 0
                ? "everything paired"
                : `${plural(unpairedCount, "transaction")} without a matching exact pair`}
              {" · "}Click any item to inspect or edit it.
            </p>
          </div>
        </div>

        <SegmentedControl
          mode="tabs"
          size="sm"
          className="!w-fit"
          aria-label="Filter reimbursement transactions"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `All (${totalItems})` },
            { value: "unpaired", label: `Unpaired (${unpairedCount})` },
            { value: "paired", label: `Paired (${pairedCount})` },
          ]}
        />
      </div>

      {/* Side-by-side Switching Out vs Switching In */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Switching Out */}
        <section
          aria-label="Switching out transactions"
          className="flex flex-col overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5 dark:border-gray-800">
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                Switching out
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {plural(visibleOut.length, "item")} shown · paid out / transferred
              </p>
            </div>
            <span className="text-sm font-bold text-gray-900 tabular-nums dark:text-white">
              {formatCurrency(totalOut)}
            </span>
          </div>

          {visibleOut.length === 0 ? (
            <p className="py-10 text-center text-xs text-gray-400">
              No {filter === "all" ? "" : `${filter} `}switching-out transactions.
            </p>
          ) : (
            <ul className="divide-y divide-gray-50 dark:divide-gray-800">
              {visibleOut.map((tx) => {
                const pairNum = pairById.get(tx.id);
                const from = tx.fromCC ? tx.creditCardName || "Credit card" : tx.fromBank;
                return (
                  <li key={tx.id}>
                    <button
                      type="button"
                      onClick={() => onSelectTx(tx)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <CategoryIllustration category={tx.category} type="expense" size={32} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {tx.description || tx.subCategory || tx.category}
                            </p>
                            {pairNum ? (
                              <StatusBadge tone="success" size="sm">
                                Pair #{pairNum}
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="warning" size="sm">
                                <Link2Off className="mr-1 inline h-3 w-3" />
                                Unpaired
                              </StatusBadge>
                            )}
                          </div>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-gray-500 dark:text-gray-400">
                            <span>{format(parseISO(tx.date), "d MMM")}</span>
                            <span>·</span>
                            <span>
                              {tx.category} › {tx.subCategory}
                            </span>
                            {from && (
                              <>
                                <span>·</span>
                                <span>{from}</span>
                              </>
                            )}
                            {tx.toBank && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                                <ArrowRight className="h-3 w-3" />
                                {tx.toBank}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                        {formatCurrency(tx.amount)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Switching In */}
        <section
          aria-label="Switching in transactions"
          className="flex flex-col overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5 dark:border-gray-800">
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                Switching in
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {plural(visibleIn.length, "item")} shown · reimbursed / received
              </p>
            </div>
            <span className="text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
              +{formatCurrency(totalIn)}
            </span>
          </div>

          {visibleIn.length === 0 ? (
            <p className="py-10 text-center text-xs text-gray-400">
              No {filter === "all" ? "" : `${filter} `}switching-in transactions.
            </p>
          ) : (
            <ul className="divide-y divide-gray-50 dark:divide-gray-800">
              {visibleIn.map((tx) => {
                const pairNum = pairById.get(tx.id);
                return (
                  <li key={tx.id}>
                    <button
                      type="button"
                      onClick={() => onSelectTx(tx)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <CategoryIllustration category={tx.category} type="income" size={32} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {tx.description || tx.subCategory || tx.category}
                            </p>
                            {pairNum ? (
                              <StatusBadge tone="success" size="sm">
                                Pair #{pairNum}
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="warning" size="sm">
                                <Link2Off className="mr-1 inline h-3 w-3" />
                                Unpaired
                              </StatusBadge>
                            )}
                          </div>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-gray-500 dark:text-gray-400">
                            <span>{format(parseISO(tx.date), "d MMM")}</span>
                            <span>·</span>
                            <span>
                              {tx.category} › {tx.subCategory}
                            </span>
                            {tx.toBank && (
                              <>
                                <span>·</span>
                                <span>{tx.toBank}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                        +{formatCurrency(tx.amount)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
