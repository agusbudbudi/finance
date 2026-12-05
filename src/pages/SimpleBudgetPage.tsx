import { useState, useEffect, useMemo } from "react";
import { Plus, Trash2, Info, Edit2 } from "lucide-react";
import { useSimpleBudgetStore } from "../stores/useSimpleBudgetStore";
import { useSimpleTransactionStore } from "../stores/useSimpleTransactionStore";
import { SimpleBudgetItem } from "../types/simpleBudget";
import { Select } from "../components/common/Select";
import { MonthSelector } from "../components/common/MonthSelector";
import { toast } from "../components/common/Toast";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { Drawer } from "../components/common/Drawer";
import { CategoryIllustration, categoryOptions, getCategoryColor } from "../components/simple-mode/CategoryIllustration";
import { EmptyState, emptyPrimaryBtn } from "../components/common/EmptyState";
import { DetailList, MobileActionBar, PageHeader } from "../components/common/layout";
import { inputClass, labelClass } from "../components/common/form";
import { Button, buttonClass, headerActionClass } from "../components/common/Button";
import { plural } from "../utils/plural";
import { useUIStore } from "../stores/useUIStore";
import { isNotCounted } from "../utils/simpleFlows";
import { useSubmitting } from "../hooks/useSubmitting";
import { ALL_SUB_CATEGORIES, budgetTransactions, spentAcrossBudgets, spentByCategory } from "../utils/simpleBudget";
import { BudgetBreakdownBar, type BudgetSegment } from "../components/simple-mode/BudgetBreakdownBar";
import { format, parseISO } from "date-fns";
import type { SimpleTransaction } from "../types/simpleTransaction";

interface Config {
  categories: Record<string, string[]>;
  incomeCategories: Record<string, string[]>;
}

const formatRupiah = (val: string) => {
  const num = val.replace(/\D/g, "");
  return num ? Number(num).toLocaleString("id-ID") : "";
};

const parseRupiah = (val: string) => Number(val.replace(/\D/g, "")) || 0;

export const SimpleBudgetPage = () => {
  const selectedMonth = useUIStore((s) => s.simpleMonth);
  const setSelectedMonth = useUIStore((s) => s.setSimpleMonth);
  const [config, setConfig] = useState<Config | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SimpleBudgetItem | null>(null);
  // Budget open in the read-only detail view (the form can sit on top of it while editing).
  const [viewId, setViewId] = useState<string | null>(null);

  // Form state
  const [form, setForm] = useState({
    name: "",
    category: "",
    subCategory: "",
    amountRaw: "",
  });

  const { budgets, addBudget, updateBudget, deleteBudget } =
    useSimpleBudgetStore();
  const { transactions } = useSimpleTransactionStore();

  useEffect(() => {
    fetch("/simple-mode-config.json")
      .then((r) => r.json())
      .then(setConfig);
  }, []);

  const subCategories = useMemo(
    () =>
      config && form.category ? (config.categories[form.category] ?? []) : [],
    [config, form.category],
  );

  // Monthly pure income (excludes Switching In and loans)
  const monthlyPureIncome = useMemo(() => {
    const incomes = transactions.filter(
      (t) => t.type === "income" && t.date.startsWith(selectedMonth),
    );
    const switchingIn = incomes
      .filter((t) => isNotCounted(t))
      .reduce((s, t) => s + t.amount, 0);
    return incomes.reduce((s, t) => s + t.amount, 0) - switchingIn;
  }, [transactions, selectedMonth]);

  // Compute stats per budget item
  const budgetStats = useMemo(
    () =>
      budgets.map((b) => {
        const matching = budgetTransactions(b, transactions, selectedMonth);
        const spent = matching.reduce((s, t) => s + t.amount, 0);
        // Category-wide budget: spending per sub category, coloured by its place in the config.
        const segments = b.subCategory ? [] : budgetSegments(matching, config?.categories[b.category] ?? []);
        const remaining = b.amount - spent;
        const pctIncome =
          monthlyPureIncome > 0 ? (b.amount / monthlyPureIncome) * 100 : 0;
        const pctUsed =
          b.amount > 0 ? Math.min((spent / b.amount) * 100, 100) : 0;
        return {
          ...b,
          spent,
          remaining,
          pctIncome,
          pctUsed,
          txCount: matching.length,
          segments,
          transactions: matching,
        };
      }),
    [budgets, transactions, selectedMonth, monthlyPureIncome, config],
  );

  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  // Each transaction once, even if it matches a category budget and a sub category budget.
  const totalSpent = useMemo(() => spentAcrossBudgets(budgets, transactions, selectedMonth), [budgets, transactions, selectedMonth]);
  const totalRemaining = totalBudget - totalSpent;
  // Total bar split by category, in config order, coloured like each category's illustration.
  const totalSegments = useMemo<BudgetSegment[]>(() => {
    const byCat = spentByCategory(budgets, transactions, selectedMonth);
    const order = Object.keys(config?.categories ?? {});
    const rank = (c: string) => (order.indexOf(c) === -1 ? order.length : order.indexOf(c));
    return [...byCat.entries()]
      .sort(([a], [b]) => rank(a) - rank(b))
      .map(([name, v]) => ({ name, ...v, color: getCategoryColor(name) }));
  }, [budgets, transactions, selectedMonth, config]);

  const openAdd = () => {
    setViewId(null);
    setEditingItem(null);
    setForm({ name: "", category: "", subCategory: "", amountRaw: "" });
    setIsModalOpen(true);
  };

  const openEdit = (item: SimpleBudgetItem) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      category: item.category,
      subCategory: item.subCategory,
      amountRaw: item.amount.toLocaleString("id-ID"),
    });
    setIsModalOpen(true);
  };

  const { busy: savingBudget, run: runSave } = useSubmitting();

  const handleSave = async () => {
    if (!form.name || !form.category || !form.amountRaw)
      return;
    const amount = parseRupiah(form.amountRaw);
    if (editingItem) {
      await updateBudget(editingItem.id, {
        name: form.name,
        category: form.category,
        subCategory: form.subCategory,
        amount,
      });
    } else {
      const newItem: SimpleBudgetItem = {
        id: crypto.randomUUID(),
        name: form.name,
        category: form.category,
        subCategory: form.subCategory,
        amount,
        createdAt: new Date().toISOString(),
      };
      await addBudget(newItem);
    }
    toast.success(editingItem ? "Budget updated" : "Budget added", `${form.name} · Rp ${amount.toLocaleString("id-ID")}`);
    setIsModalOpen(false); // an edit opened from the detail view returns to it
  };

  const deleteItem = async (item: SimpleBudgetItem) => {
    const ok = await confirmDialog({
      title: "Delete budget?",
      description: `"${item.name}" will be removed. This action can't be undone.`,
    });
    if (!ok) return;
    try {
      await deleteBudget(item.id);
      if (viewId === item.id) setViewId(null);
      toast.success("Budget deleted", item.name);
    } catch {
      toast.error("Couldn't delete budget", "Please try again.");
    }
  };

  const usedPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const budgetOfIncome = monthlyPureIncome > 0 ? (totalBudget / monthlyPureIncome) * 100 : null;
  const isOverall = totalRemaining < 0;
  const viewItem = viewId ? (budgetStats.find((b) => b.id === viewId) ?? null) : null;
  const closeDrawer = () => {
    setIsModalOpen(false);
    setViewId(null);
  };
  // Cancel in the form: back to the detail view when the edit came from it, otherwise close.
  const cancelForm = () => {
    setIsModalOpen(false);
    if (!(editingItem && viewId === editingItem.id)) setViewId(null);
  };

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-0">
        {/* Header */}
        <PageHeader
          title="Budget"
          description="Set spending limits per category and track actuals automatically."
          actions={
            <>
              <MonthSelector value={selectedMonth} onChange={setSelectedMonth} />
            <button
              type="button"
              onClick={openAdd}
              className={headerActionClass()}
            >
              <Plus className="h-4 w-4" />
              Add budget
            </button>
            </>
          }
        />

        {/* Key numbers */}
        <section
          aria-label="Budget totals"
          className="flex flex-col gap-5 rounded-lg border border-gray-100 bg-white p-5 md:p-6 dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Total budget</span>
              <span className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{rp(totalBudget)}</span>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {plural(budgets.length, "item")}
                {budgetOfIncome !== null && ` · ${budgetOfIncome.toFixed(0)}% of income`}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Spent</span>
              <span className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{rp(totalSpent)}</span>
              <span className="text-xs text-gray-500 dark:text-gray-400">{usedPct.toFixed(1)}% of budget</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{isOverall ? "Over budget" : "Remaining"}</span>
              <span
                className={`text-2xl font-bold tracking-tight ${
                  isOverall ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {rp(Math.abs(totalRemaining))}
              </span>
              <span className={`text-xs ${isOverall ? "text-rose-600 dark:text-rose-400" : "text-gray-500 dark:text-gray-400"}`}>
                {isOverall ? "Over budget!" : "Under budget"}
              </span>
            </div>
          </div>
          {totalSegments.length > 0 && totalBudget > 0 ? (
            <BudgetBreakdownBar segments={totalSegments} budget={totalBudget} budgetLabel="total budget" />
          ) : (
            <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
              <div className={`h-full rounded-full ${barColor(usedPct)}`} style={{ width: `${Math.min(usedPct, 100)}%` }} />
            </div>
          )}
          {monthlyPureIncome > 0 && (
            <div className="flex items-start gap-2.5 rounded-md bg-gray-50 px-3.5 py-3 text-sm text-gray-600 dark:bg-gray-800/60 dark:text-gray-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
              <span>
                Pure income this month:{" "}
                <strong className="font-semibold text-emerald-600 dark:text-emerald-400">{rp(monthlyPureIncome)}</strong> —
                "% of income" below is relative to this figure.
              </span>
            </div>
          )}
        </section>

        {/* Budget list */}
        {budgetStats.length === 0 ? (
          <BudgetsEmpty onAdd={openAdd} />
        ) : (
          <section
            aria-label="Budget items"
            className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-xs md:px-5 md:text-sm dark:border-gray-800 dark:bg-gray-800/40">
              <span className="font-semibold text-gray-700 dark:text-gray-300">Budget items</span>
              <span className="text-gray-500">{plural(budgetStats.length, "item")}</span>
            </div>
            <ul className="divide-y divide-gray-50 dark:divide-gray-800">
              {budgetStats.map((item) => (
                <BudgetRow
                  key={item.id}
                  item={item}
                  onView={() => {
                    setIsModalOpen(false);
                    setViewId(item.id);
                  }}
                  onEdit={() => {
                    setViewId(null);
                    openEdit(item);
                  }}
                  onDelete={() => deleteItem(item)}
                />
              ))}
            </ul>
          </section>
        )}
      </div>

      <BudgetDrawer
        isOpen={isModalOpen || !!viewItem}
        view={isModalOpen ? null : viewItem}
        month={selectedMonth}
        onCancel={cancelForm}
        onEditView={() => viewItem && openEdit(viewItem)}
        onDeleteView={() => viewItem && deleteItem(viewItem)}
        form={form}
        setForm={setForm}
        subCategories={subCategories}
        categories={config ? Object.keys(config.categories) : []}
        onClose={closeDrawer}
        onSave={() => runSave(handleSave)}
        saving={savingBudget}
        isEdit={!!editingItem}
      />

      {/* Mobile action */}
      <MobileActionBar>
        <button
          type="button"
          onClick={openAdd}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
        >
          <Plus className="h-5 w-5" />
          Add budget
        </button>
      </MobileActionBar>
    </div>
  );
};

// ─── Sub-components ────────────────────────────────────────────────────────────

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

const SERIES_SLOTS = 8;

/**
 * Spending per sub category for a category-wide budget. Each sub category keeps the colour of its
 * position in the config (so colours don't shift month to month); past 8 they fold into "Other".
 */
const budgetSegments = (txs: { subCategory: string; amount: number }[], subOrder: string[]): BudgetSegment[] => {
  const bySub = new Map<string, { amount: number; count: number }>();
  for (const t of txs) {
    const cur = bySub.get(t.subCategory) ?? { amount: 0, count: 0 };
    bySub.set(t.subCategory, { amount: cur.amount + t.amount, count: cur.count + 1 });
  }
  const slotOf = (name: string) => {
    const i = subOrder.indexOf(name);
    return i >= 0 && i < SERIES_SLOTS ? i : SERIES_SLOTS; // unknown / 9th+ → Other
  };
  const known: (BudgetSegment & { slot: number })[] = [];
  const other = { amount: 0, count: 0 };
  for (const [name, v] of bySub) {
    const slot = slotOf(name);
    if (slot === SERIES_SLOTS) {
      other.amount += v.amount;
      other.count += v.count;
    } else known.push({ name, ...v, slot, color: `var(--series-${slot + 1})` });
  }
  known.sort((a, b) => a.slot - b.slot);
  const segs: BudgetSegment[] = known.map(({ slot: _slot, ...s }) => s);
  if (other.amount > 0) segs.push({ name: "Other", ...other, color: "var(--series-other)" });
  return segs;
};

const barColor = (pct: number) => (pct >= 90 ? "bg-rose-500" : pct >= 70 ? "bg-amber-500" : "bg-primary-500");

type BudgetStat = SimpleBudgetItem & {
  spent: number;
  remaining: number;
  pctIncome: number;
  pctUsed: number;
  txCount: number;
  segments: BudgetSegment[];
  transactions: SimpleTransaction[];
};

const BudgetStatusBadge = ({ item }: { item: Pick<BudgetStat, "remaining" | "pctUsed"> }) => {
  const isOver = item.remaining < 0;
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-semibold ${
        isOver
          ? "bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-300"
          : item.pctUsed >= 70
            ? "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
            : "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
      }`}
    >
      {isOver ? "Limit exceeded" : item.pctUsed >= 70 ? "Getting close" : "On track"}
    </span>
  );
};

/** Read-only budget detail: totals, breakdown (chart + table) and the month's matching transactions. */
const BudgetView = ({ item, month }: { item: BudgetStat; month: string }) => {
  const isOver = item.remaining < 0;
  const realPct = item.amount > 0 ? (item.spent / item.amount) * 100 : 0;
  const monthLabel = format(parseISO(`${month}-01`), "MMMM yyyy");
  const txs = [...item.transactions].sort(
    (a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
  );
  const MAX_TX = 30;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3">
        <CategoryIllustration category={item.category} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-gray-900 dark:text-white">{item.name}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {item.category} · {item.subCategory || ALL_SUB_CATEGORIES}
          </p>
        </div>
        <BudgetStatusBadge item={item} />
      </div>

      <div className="flex flex-col gap-3">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">Spent in {monthLabel}</p>
          <p className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            {rp(item.spent)} <span className="text-base font-normal text-gray-400">/ {rp(item.amount)}</span>
          </p>
          <p className={`text-sm font-medium ${isOver ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {isOver ? `${rp(Math.abs(item.remaining))} over budget` : `${rp(item.remaining)} available`}
          </p>
        </div>
        {item.segments.length > 0 ? (
          <BudgetBreakdownBar segments={item.segments} budget={item.amount} />
        ) : (
          <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
            <div className={`h-full rounded-full ${barColor(item.pctUsed)}`} style={{ width: `${item.pctUsed}%` }} />
          </div>
        )}
      </div>

      <DetailList
        rows={[
          ["Monthly limit", rp(item.amount)],
          ["Spent", `${rp(item.spent)} · ${realPct.toFixed(0)}%`],
          [isOver ? "Over by" : "Remaining", rp(Math.abs(item.remaining))],
          ["Share of income", `${item.pctIncome.toFixed(1)}%`],
          ["Transactions", String(item.txCount)],
        ]}
      />

      {item.segments.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">By sub category</h3>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
            {item.segments.map((s) => (
              <li key={s.name} className="flex items-center gap-2.5 px-3 py-2.5 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-gray-700 dark:text-gray-200">
                  {s.name} <span className="text-xs text-gray-400">· {plural(s.count, "transaction")}</span>
                </span>
                <span className="font-semibold text-gray-900 dark:text-white">{rp(s.amount)}</span>
                <span className="w-11 text-right text-xs tabular-nums text-gray-500 dark:text-gray-400">
                  {item.amount > 0 ? ((s.amount / item.amount) * 100).toFixed(0) : 0}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Transactions in {monthLabel}</h3>
        {txs.length === 0 ? (
          <p className="rounded-lg bg-gray-50 px-3 py-4 text-center text-sm text-gray-500 dark:bg-gray-800/50 dark:text-gray-400">
            Nothing spent against this budget yet.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
            {txs.slice(0, MAX_TX).map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{t.description || t.subCategory}</p>
                  <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                    {format(parseISO(t.date), "EEE, d MMM")} · {t.subCategory}
                    {t.fromCC ? ` · ${t.creditCardName || "Credit card"}` : t.fromBank ? ` · ${t.fromBank}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-gray-900 dark:text-white">{rp(t.amount)}</span>
              </li>
            ))}
            {txs.length > MAX_TX && (
              <li className="px-3 py-2.5 text-center text-xs text-gray-500 dark:text-gray-400">
                and {plural(txs.length - MAX_TX, "more transaction")}
              </li>
            )}
          </ul>
        )}
      </section>
    </div>
  );
};

const BudgetRow = ({
  item,
  onView,
  onEdit,
  onDelete,
}: {
  item: {
    id: string;
    name: string;
    category: string;
    subCategory: string;
    amount: number;
    spent: number;
    remaining: number;
    pctIncome: number;
    pctUsed: number;
    txCount: number;
    segments: BudgetSegment[];
  };
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) => {
  const isOver = item.remaining < 0;
  const realPct = item.amount > 0 ? (item.spent / item.amount) * 100 : 0;

  return (
    <li
      role="button"
      tabIndex={0}
      aria-label={`View ${item.name}`}
      onClick={onView}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onView();
        }
      }}
      className="group flex cursor-pointer flex-col gap-3 px-4 py-4 outline-none transition-colors hover:bg-gray-50/70 focus-visible:bg-gray-50 md:px-5 dark:hover:bg-gray-800/40 dark:focus-visible:bg-gray-800/60"
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <CategoryIllustration category={item.category} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{item.name}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {item.category} · {item.subCategory || ALL_SUB_CATEGORIES}
          </p>
        </div>
        <div className="order-last w-full sm:order-none sm:w-auto sm:text-right">
          <p className="text-sm font-semibold text-gray-900 dark:text-white">
            {rp(item.spent)} <span className="font-normal text-gray-400">/ {rp(item.amount)}</span>
          </p>
          <p className={`text-xs font-medium ${isOver ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {isOver ? `${rp(Math.abs(item.remaining))} over budget` : `${rp(item.remaining)} available`}
          </p>
        </div>
        <div className="flex items-center md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          <button type="button" onClick={(e) => { e.stopPropagation(); onEdit(); }} aria-label={`Edit ${item.name}`} className="p-1.5 text-gray-400 hover:text-primary-500">
            <Edit2 className="h-4 w-4" />
          </button>
          <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(); }} aria-label={`Delete ${item.name}`} className="p-1.5 text-gray-400 hover:text-rose-500">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex items-start gap-3">
        {item.segments.length > 0 ? (
          <div className="flex-1 pt-0.5">
            <BudgetBreakdownBar segments={item.segments} budget={item.amount} />
          </div>
        ) : (
          <div className="mt-1.5 h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
            <div className={`h-full rounded-full ${barColor(item.pctUsed)}`} style={{ width: `${item.pctUsed}%` }} />
          </div>
        )}
        <span className={`w-12 text-right text-xs font-semibold ${isOver ? "text-rose-600 dark:text-rose-400" : "text-gray-700 dark:text-gray-300"}`}>
          {realPct.toFixed(0)}%
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
        <span>
          {item.pctIncome.toFixed(1)}% of income · {plural(item.txCount, "transaction")}
        </span>
        <BudgetStatusBadge item={item} />
      </div>
    </li>
  );
};

type BudgetForm = { name: string; category: string; subCategory: string; amountRaw: string };

const BudgetDrawer = ({
  isOpen,
  form,
  setForm,
  categories,
  subCategories,
  onClose,
  onSave,
  saving,
  isEdit,
  view,
  month,
  onCancel,
  onEditView,
  onDeleteView,
}: {
  /** When set (and the form isn't open), the drawer shows this budget read-only. */
  view: BudgetStat | null;
  month: string;
  onCancel: () => void;
  onEditView: () => void;
  onDeleteView: () => void;
  isOpen: boolean;
  form: BudgetForm;
  setForm: React.Dispatch<React.SetStateAction<BudgetForm>>;
  categories: string[];
  subCategories: string[];
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
  isEdit: boolean;
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const isValid = form.name && form.category && form.amountRaw;
  const title = view ? "Budget details" : isEdit ? "Edit budget" : "Add budget";

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      footer={
        view ? (
          <div key="view-footer" className="flex gap-2">
            <button
              type="button"
              onClick={onDeleteView}
              aria-label={`Delete ${view.name}`}
              className={buttonClass("danger-icon", "lg")}
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button type="button" onClick={onEditView} className={buttonClass("primary", "lg", "flex-1")}>
              <Edit2 className="h-4 w-4" />
              Edit budget
            </button>
          </div>
        ) : (
        <div key="form-footer" className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className={buttonClass("secondary", "lg", "flex-1")}
          >
            Cancel
          </button>
          <Button
            type="submit"
            form="budget-form"
            disabled={!isValid}
            loading={saving}
            className="flex-[2]"
          >
            {isEdit ? "Save changes" : "Add budget"}
          </Button>
        </div>
        )
      }
    >
      {view ? (
        <BudgetView item={view} month={month} />
      ) : (
      <form
        id="budget-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (isValid) onSave();
        }}
        className="flex flex-col gap-5"
      >
        <div>
          <label htmlFor="budget-amount" className={labelClass}>Monthly limit</label>
          <div className="flex h-14 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 focus-within:border-primary-500 dark:border-gray-800 dark:bg-gray-900">
            <span className="text-lg font-semibold text-gray-400">Rp</span>
            <input
              id="budget-amount"
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={form.amountRaw}
              onChange={(e) => setForm((f) => ({ ...f, amountRaw: formatRupiah(e.target.value) }))}
              className="w-full bg-transparent text-2xl font-bold text-gray-900 outline-none dark:text-white"
            />
          </div>
        </div>
        <div>
          <label htmlFor="budget-name" className={labelClass}>Name</label>
          <input
            id="budget-name"
            type="text"
            placeholder="e.g. Lunch budget"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="budget-cat" className={labelClass}>Category</label>
            <Select
              id="budget-cat"
              value={form.category}
              onChange={(v) => setForm((f) => ({ ...f, category: v, subCategory: v === f.category ? f.subCategory : "" }))}
              options={categoryOptions(categories)}
            />
          </div>
          <div>
            <label htmlFor="budget-sub" className={labelClass}>
              Sub category <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <Select
              id="budget-sub"
              value={form.subCategory}
              onChange={(v) => setForm((f) => ({ ...f, subCategory: v }))}
              options={subCategories}
              emptyOption={form.category ? ALL_SUB_CATEGORIES : undefined}
              placeholder="Pick category first"
              disabled={!form.category}
            />
          </div>
        </div>
        <p className="text-xs text-gray-400">
          {form.category && !form.subCategory
            ? `All spending in ${form.category} counts against the limit, every month (transfers and Switching Out excluded).`
            : "Spending in this category + sub category is counted against the limit automatically, every month."}
        </p>
      </form>
      )}
    </Drawer>
  );
};

const BudgetsEmpty = ({ onAdd }: { onAdd: () => void }) => (
  <div className="rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
    <EmptyState
      illustration="target"
      title="No budgets yet"
      description="Create your first budget to start tracking spending against your targets."
      action={
        <button type="button" onClick={onAdd} className={emptyPrimaryBtn}>
          <Plus className="h-4 w-4" />
          Add first budget
        </button>
      }
    />
  </div>
);
