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
  // A mirrored receiving leg ("transfer-in:<id>") belongs to the expense it came from: pair those first,
  // so same-amount transfers to different accounts can't swap partners.
  const outIds = new Set(sortedOuts.map((o) => o.id));
  for (let i = remainingIns.length - 1; i >= 0; i--) {
    const m = remainingIns[i];
    const outId = m.id.startsWith("transfer-in:") ? m.id.slice("transfer-in:".length) : "";
    if (!outId || !outIds.has(outId)) continue;
    remainingIns.splice(i, 1);
    pairById.set(outId, pairNum);
    pairById.set(m.id, pairNum);
    pairNum++;
  }

  for (const out of sortedOuts) {
    if (pairById.has(out.id)) continue;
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

/** One side (out or in) of a paired row: icon, title, meta, amount aligned right. */
const PairSide = ({
  tx,
  direction,
  onSelect,
}: {
  tx: SimpleTransaction;
  direction: "out" | "in";
  onSelect: (tx: SimpleTransaction) => void;
}) => {
  const isIn = direction === "in";
  const tone = isIn ? "text-emerald-600 dark:text-emerald-400" : "text-gray-900 dark:text-white";
  return (
    <button
      type="button"
      onClick={() => onSelect(tx)}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-md p-1.5 -m-1.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60"
    >
      <CategoryIllustration category={tx.category} type={isIn ? "income" : "expense"} size={30} />
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-medium ${tone}`}>
          {tx.description || tx.subCategory || tx.category}
        </p>
        <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
          {format(parseISO(tx.date), "d MMM")} · {tx.category}
          {tx.subCategory ? ` › ${tx.subCategory}` : ""}
        </p>
      </div>
      <span className={`shrink-0 text-sm font-semibold tabular-nums ${tone}`}>
        {isIn ? "+" : "−"}
        {formatCurrency(tx.amount)}
      </span>
    </button>
  );
};

export const SummaryReimbursementsTab = ({
  switchingOut,
  switchingIn,
  net,
  onSelectTx,
}: Props) => {
  const [filter, setFilter] = useState<FilterMode>("all");

  const pairById = useMemo(
    () => pairReimbursements(switchingOut, switchingIn),
    [switchingOut, switchingIn],
  );

  /** Build paired rows: each pair appears once with its out + in transaction side by side. */
  const pairs: { pairNum: number; out: SimpleTransaction; in: SimpleTransaction }[] = [];
  const seenOut = new Set<string>();
  const seenIn = new Set<string>();

  for (const [id, pairNum] of pairById) {
    const tx = switchingOut.find((t) => t.id === id) ?? switchingIn.find((t) => t.id === id);
    if (!tx) continue;
    let entry = pairs.find((p) => p.pairNum === pairNum);
    if (!entry) {
      entry = { pairNum, out: null as unknown as SimpleTransaction, in: null as unknown as SimpleTransaction };
      pairs.push(entry);
    }
    if (tx.type === "expense") {
      entry.out = tx;
      seenOut.add(tx.id);
    } else {
      entry.in = tx;
      seenIn.add(tx.id);
    }
  }
  pairs.sort((a, b) => a.pairNum - b.pairNum);


  const totalItems = switchingOut.length + switchingIn.length;
  const pairedIdsCount = pairById.size;
  const pairedCount = pairedIdsCount / 2;
  const unpairedCount = totalItems - pairedIdsCount;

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

  // Newest first, like the rest of the app.
  const unpairedOut = sortedOut.filter((t) => !seenOut.has(t.id));
  const unpairedIn = sortedIn.filter((t) => !seenIn.has(t.id));
  const showUnpaired = filter !== "paired";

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
                ? "Net balance is Rp 0: outflows and inflows balance out"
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

      {/* Paired rows: out + in side by side in one row */}
      {pairs.length > 0 && filter !== "unpaired" && (
        <section
          aria-label="Paired reimbursements"
          className="flex flex-col overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3.5 dark:border-gray-800">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                Paired transactions
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {plural(pairs.length, "pair")} matched by exact amount
              </p>
            </div>
            <StatusBadge tone="success" size="sm">Net zero</StatusBadge>
          </div>
          <ul className="divide-y divide-gray-50 dark:divide-gray-800">
            {pairs.map((p) => (
              <li key={`pair-${p.pairNum}`} className="px-5 py-3">
                <div className="mb-2 lg:hidden">
                  <StatusBadge tone="success" size="sm">Pair #{p.pairNum}</StatusBadge>
                </div>
                <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
                  <span className="hidden w-16 shrink-0 lg:block">
                    <StatusBadge tone="success" size="sm">#{p.pairNum}</StatusBadge>
                  </span>
                  <PairSide tx={p.out} direction="out" onSelect={onSelectTx} />
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center self-center rounded-full bg-gray-100 dark:bg-gray-800">
                    <ArrowRight className="h-3.5 w-3.5 rotate-90 text-gray-500 lg:rotate-0 dark:text-gray-400" />
                  </div>
                  <PairSide tx={p.in} direction="in" onSelect={onSelectTx} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {showUnpaired && (
        <>
        {/* Switching Out */}
        <section
          aria-label="Unpaired switching out"
          className="flex flex-col overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5 dark:border-gray-800">
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                Switching out - unpaired
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {plural(unpairedOut.length, "item")} shown · paid out / transferred
              </p>
            </div>
            <span className="text-sm font-bold text-gray-900 tabular-nums dark:text-white">
              {formatCurrency(unpairedOut.reduce((s, t) => s + t.amount, 0))}
            </span>
          </div>
          <ul className="divide-y divide-gray-50 dark:divide-gray-800">
            {unpairedOut.map((tx) => (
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
                        <StatusBadge tone="warning" size="sm">
                          <Link2Off className="mr-1 inline h-3 w-3" />
                          Unpaired
                        </StatusBadge>
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-gray-500 dark:text-gray-400">
                        <span>{format(parseISO(tx.date), "d MMM")}</span>
                        <span>·</span>
                        <span>{tx.category} › {tx.subCategory}</span>
                        {tx.fromBank && (
                          <>
                            <span>·</span>
                            <span>{tx.fromBank}</span>
                          </>
                        )}
                        {tx.toBank && (
                          <>
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                              <ArrowRight className="h-3 w-3" />
                              {tx.toBank}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                    {formatCurrency(tx.amount)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Switching In */}
        <section
          aria-label="Unpaired switching in"
          className="flex flex-col overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5 dark:border-gray-800">
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                Switching in - unpaired
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {plural(unpairedIn.length, "item")} shown · reimbursed / received
              </p>
            </div>
            <span className="text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
              +{formatCurrency(unpairedIn.reduce((s, t) => s + t.amount, 0))}
            </span>
          </div>
          <ul className="divide-y divide-gray-50 dark:divide-gray-800">
            {unpairedIn.map((tx) => (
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
                        <StatusBadge tone="warning" size="sm">
                          <Link2Off className="mr-1 inline h-3 w-3" />
                          Unpaired
                        </StatusBadge>
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-gray-500 dark:text-gray-400">
                        <span>{format(parseISO(tx.date), "d MMM")}</span>
                        <span>·</span>
                        <span>{tx.category} › {tx.subCategory}</span>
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
            ))}
          </ul>
        </section>
        </>
      )}
    </div>
  );
};
