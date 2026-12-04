import { useState, useEffect, useMemo } from "react";
import { Plus, Trash2, Target, Info, Edit2, X } from "lucide-react";
import { useSimpleBudgetStore } from "../stores/useSimpleBudgetStore";
import { useSimpleTransactionStore } from "../stores/useSimpleTransactionStore";
import { SimpleBudgetItem } from "../types/simpleBudget";
import { Select } from "../components/common/Select";
import { MonthSelector } from "../components/common/MonthSelector";
import { toast } from "../components/common/Toast";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { categoryOptions } from "../components/simple-mode/CategoryIllustration";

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
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7),
  );
  const [config, setConfig] = useState<Config | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SimpleBudgetItem | null>(null);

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

  // Monthly pure income (exclude Switching In)
  const monthlyPureIncome = useMemo(() => {
    const incomes = transactions.filter(
      (t) => t.type === "income" && t.date.startsWith(selectedMonth),
    );
    const switchingIn = incomes
      .filter((t) => t.subCategory === "Switching In")
      .reduce((s, t) => s + t.amount, 0);
    return incomes.reduce((s, t) => s + t.amount, 0) - switchingIn;
  }, [transactions, selectedMonth]);

  // Compute stats per budget item
  const budgetStats = useMemo(
    () =>
      budgets.map((b) => {
        const matching = transactions.filter(
          (t) =>
            (t.type === "expense" || !t.type) &&
            t.date.startsWith(selectedMonth) &&
            t.category === b.category &&
            t.subCategory === b.subCategory,
        );
        const spent = matching.reduce((s, t) => s + t.amount, 0);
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
        };
      }),
    [budgets, transactions, selectedMonth, monthlyPureIncome],
  );

  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = budgetStats.reduce((s, b) => s + b.spent, 0);
  const totalRemaining = totalBudget - totalSpent;

  const openAdd = () => {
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

  const handleSave = async () => {
    if (!form.name || !form.category || !form.subCategory || !form.amountRaw)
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
    setIsModalOpen(false);
  };

  const usedPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const budgetOfIncome = monthlyPureIncome > 0 ? (totalBudget / monthlyPureIncome) * 100 : null;
  const isOverall = totalRemaining < 0;
  const closeDrawer = () => setIsModalOpen(false);

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-0">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Budget Planner</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Set spending limits per category and track actuals automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <MonthSelector value={selectedMonth} onChange={setSelectedMonth} />
            <button
              type="button"
              onClick={openAdd}
              className="hidden h-11 items-center gap-2 rounded-lg bg-primary-500 px-4 text-sm font-semibold text-white hover:bg-primary-600 md:flex"
            >
              <Plus className="h-4 w-4" />
              Add budget
            </button>
          </div>
        </header>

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
                {budgets.length} items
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
          <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
            <div className={`h-full rounded-full ${barColor(usedPct)}`} style={{ width: `${Math.min(usedPct, 100)}%` }} />
          </div>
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
          <EmptyState onAdd={openAdd} />
        ) : (
          <section
            aria-label="Budget items"
            className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-xs md:px-5 md:text-sm dark:border-gray-800 dark:bg-gray-800/40">
              <span className="font-semibold text-gray-700 dark:text-gray-300">Budget items</span>
              <span className="text-gray-500">{budgetStats.length} items</span>
            </div>
            <ul className="divide-y divide-gray-50 dark:divide-gray-800">
              {budgetStats.map((item) => (
                <BudgetRow
                  key={item.id}
                  item={item}
                  onEdit={() => openEdit(item)}
                  onDelete={async () => {
                    const ok = await confirmDialog({
                      title: "Delete budget?",
                      description: `"${item.name}" will be removed. This action can't be undone.`,
                    });
                    if (!ok) return;
                    try {
                      await deleteBudget(item.id);
                      toast.success("Budget deleted", item.name);
                    } catch {
                      toast.error("Couldn't delete budget", "Please try again.");
                    }
                  }}
                />
              ))}
            </ul>
          </section>
        )}
      </div>

      <BudgetDrawer
        isOpen={isModalOpen}
        form={form}
        setForm={setForm}
        subCategories={subCategories}
        categories={config ? Object.keys(config.categories) : []}
        onClose={closeDrawer}
        onSave={handleSave}
        isEdit={!!editingItem}
      />

      {/* Mobile action */}
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-100 bg-white/90 p-4 backdrop-blur md:hidden dark:border-gray-900 dark:bg-gray-950/90">
        <button
          type="button"
          onClick={openAdd}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
        >
          <Plus className="h-5 w-5" />
          Add budget
        </button>
      </div>
    </div>
  );
};

// ─── Sub-components ────────────────────────────────────────────────────────────

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

const barColor = (pct: number) => (pct >= 90 ? "bg-rose-500" : pct >= 70 ? "bg-amber-500" : "bg-primary-500");

const BudgetRow = ({
  item,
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
  };
  onEdit: () => void;
  onDelete: () => void;
}) => {
  const isOver = item.remaining < 0;
  const realPct = item.amount > 0 ? (item.spent / item.amount) * 100 : 0;

  return (
    <li className="group flex flex-col gap-3 px-4 py-4 md:px-5">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{item.name}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {item.category} · {item.subCategory}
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
          <button type="button" onClick={onEdit} aria-label={`Edit ${item.name}`} className="p-1.5 text-gray-400 hover:text-primary-500">
            <Edit2 className="h-4 w-4" />
          </button>
          <button type="button" onClick={onDelete} aria-label={`Delete ${item.name}`} className="p-1.5 text-gray-400 hover:text-rose-500">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
          <div className={`h-full rounded-full ${barColor(item.pctUsed)}`} style={{ width: `${item.pctUsed}%` }} />
        </div>
        <span className={`w-12 text-right text-xs font-semibold ${isOver ? "text-rose-600 dark:text-rose-400" : "text-gray-700 dark:text-gray-300"}`}>
          {realPct.toFixed(0)}%
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
        <span>
          {item.pctIncome.toFixed(1)}% of income · {item.txCount} transactions
        </span>
        <span
          className={`rounded px-2 py-0.5 font-semibold ${
            isOver
              ? "bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-300"
              : item.pctUsed >= 70
                ? "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                : "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
          }`}
        >
          {isOver ? "Limit exceeded" : item.pctUsed >= 70 ? "Getting close" : "On track"}
        </span>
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
  isEdit,
}: {
  isOpen: boolean;
  form: BudgetForm;
  setForm: React.Dispatch<React.SetStateAction<BudgetForm>>;
  categories: string[];
  subCategories: string[];
  onClose: () => void;
  onSave: () => void;
  isEdit: boolean;
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const isValid = form.name && form.category && form.subCategory && form.amountRaw;
  const title = isEdit ? "Edit budget" : "Add budget";
  const labelClass = "mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400";
  const inputClass =
    "h-11 w-full rounded-lg border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-gray-800 dark:bg-gray-900 dark:text-white";

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-[60] bg-black/40 md:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        aria-label={title}
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`fixed inset-y-0 right-0 z-[70] w-full max-w-md transition-all duration-300 ease-out md:sticky md:top-0 md:z-auto md:max-w-none md:shrink-0 md:self-start md:translate-x-0 md:overflow-hidden ${
          isOpen ? "translate-x-0 md:ml-5 md:w-[400px] md:opacity-100" : "translate-x-full md:ml-0 md:w-0 md:opacity-0"
        }`}
      >
        <div className="flex h-full w-full flex-col bg-white md:h-[calc(100dvh-6rem)] md:w-[400px] md:rounded-lg md:border md:border-gray-100 dark:bg-gray-900 md:dark:border-gray-800">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800">
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form
            id="budget-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (isValid) onSave();
            }}
            className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5"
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
                <label htmlFor="budget-sub" className={labelClass}>Sub category</label>
                <Select
                  id="budget-sub"
                  value={form.subCategory}
                  onChange={(v) => setForm((f) => ({ ...f, subCategory: v }))}
                  options={subCategories}
                  placeholder={form.category ? "Select" : "Pick category first"}
                  disabled={!form.category}
                />
              </div>
            </div>
            <p className="text-xs text-gray-400">
              Spending in this category + sub category is counted against the limit automatically, every month.
            </p>
          </form>

          <div className="flex gap-2 border-t border-gray-100 px-5 py-4 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="h-11 flex-1 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="budget-form"
              disabled={!isValid}
              className="h-11 flex-[2] rounded-lg bg-primary-500 text-sm font-semibold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isEdit ? "Save changes" : "Add budget"}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

const EmptyState = ({ onAdd }: { onAdd: () => void }) => (
  <div className="flex flex-col items-center justify-center rounded-lg border border-gray-100 bg-white px-6 py-14 text-center dark:border-gray-800 dark:bg-gray-900">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-primary-50 text-primary-500 dark:bg-primary-900/30">
      <Target className="h-6 w-6" />
    </div>
    <h3 className="font-semibold text-gray-900 dark:text-white">No budgets yet</h3>
    <p className="mt-1 max-w-sm text-sm text-gray-500">
      Create your first budget to start tracking spending against your targets.
    </p>
    <button
      type="button"
      onClick={onAdd}
      className="mt-4 flex h-10 items-center gap-2 rounded-lg bg-primary-500 px-4 text-sm font-semibold text-white hover:bg-primary-600"
    >
      <Plus className="h-4 w-4" />
      Add first budget
    </button>
  </div>
);
