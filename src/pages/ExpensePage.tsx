import { useCallback, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { ArrowRightLeft, Plus, Trash2, X } from "lucide-react";
import { useExpenseStore } from "../stores/useExpenseStore";
import { useAccountsStore } from "../stores/useAccountsStore";
import { useCreditCardStore } from "../stores/useCreditCardStore";
import { MonthSelector } from "../components/common/MonthSelector";
import { Select } from "../components/common/Select";
import { BankLogo } from "../components/common/BankLogo";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { toast } from "../components/common/Toast";
import { CategoryIllustration } from "../components/simple-mode/CategoryIllustration";
import { ExpenseDrawer, ExpenseDrawerState } from "../components/expense/ExpenseDrawer";
import { formatCurrency } from "../utils/formatters";
import { localDay, localMonth } from "../utils/dates";
import { Expense, ExpenseCategory } from "../types/expense";
import { ExpenseFormData } from "../services/validators/expenseSchema";
import {
  categoryLabel,
  expenseCategoryOptions,
  expenseTitle,
  illustrationCategory,
  PaidFrom,
} from "../components/expense/expenseMeta";
import { EmptyState, emptyPrimaryBtn } from "../components/common/EmptyState";
import { FilterBar, MobileActionBar, PageHeader } from "../components/common/layout";
import { SegmentedControl } from "../components/common/SegmentedControl";
import { SearchInput } from "../components/common/form";
import { plural } from "../utils/plural";
import { headerActionClass } from "../components/common/Button";
import { useRecurringStore } from "../stores/useRecurringStore";


type TypeFilter = "all" | "manual" | "allocation";


export const ExpensePage = () => {
  const { expenses, addExpense, editExpense, deleteExpense } = useExpenseStore();
  const subscriptions = useRecurringStore((st) => st.subscriptions);
  const { accounts } = useAccountsStore();
  const { cards } = useCreditCardStore();

  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  // null = closed, "add" = log form, otherwise the id of the expense being viewed
  // null = closed · "add" = log form · { id, edit } = viewing or editing one expense
  const [drawer, setDrawer] = useState<"add" | { id: string; edit: boolean } | null>(null);
  const selectedId = drawer && drawer !== "add" ? drawer.id : null;

  const accountName = useCallback((e: Expense): PaidFrom => {
    if (e.accountType === "bank") {
      const acc = accounts.find((a) => a.id === e.accountId);
      return acc ? { bank: acc.bank, label: `${acc.bank} · ${acc.name}` } : { bank: "", label: "Unknown account" };
    }
    const card = cards.find((c) => c.id === e.accountId);
    return card
      ? { bank: card.bank, label: `${card.cardName || card.bank} ·· ${card.lastFourDigits}` }
      : { bank: "", label: "Unknown card" };
  }, [accounts, cards]);

  const monthExpenses = useMemo(
    () =>
      expenses
        .filter((e) => localMonth(e.date) === selectedMonth)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [expenses, selectedMonth],
  );

  const selected = selectedId ? expenses.find((e) => e.id === selectedId) ?? null : null;

  const stats = useMemo(() => {
    const manual = monthExpenses.filter((e) => e.type !== "allocation");
    const total = manual.reduce((s, e) => s + e.amount, 0);
    const byCategory = manual.reduce<Record<string, number>>((acc, e) => {
      acc[e.category] = (acc[e.category] || 0) + e.amount;
      return acc;
    }, {});
    const top = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];
    const allocations = monthExpenses.filter((e) => e.type === "allocation");
    return {
      total,
      count: manual.length,
      avg: manual.length ? total / manual.length : 0,
      top,
      topShare: top && total > 0 ? (top[1] / total) * 100 : 0,
      allocationCount: allocations.length,
      allocationTotal: allocations.reduce((s, e) => s + e.amount, 0),
    };
  }, [monthExpenses]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return monthExpenses.filter((e) => {
      if (typeFilter === "manual" && e.type === "allocation") return false;
      if (typeFilter === "allocation" && e.type !== "allocation") return false;
      if (categoryFilter && e.category !== categoryFilter) return false;
      if (!q) return true;
      return [e.note, categoryLabel(e.category), accountName(e).label].some((s) => s?.toLowerCase().includes(q));
    });
  }, [monthExpenses, query, categoryFilter, typeFilter, accountName]);

  // Group by calendar day, newest first
  const groups = useMemo(() => {
    const map = new Map<string, Expense[]>();
    visible.forEach((e) => {
      const day = localDay(e.date);
      map.set(day, [...(map.get(day) ?? []), e]);
    });
    return [...map.entries()].map(([day, items]) => ({
      day,
      items,
      spent: items.filter((e) => e.type !== "allocation").reduce((s, e) => s + e.amount, 0),
    }));
  }, [visible]);

  // Filter offers the standard categories plus any others used this month (e.g. posted recurring bills).
  const categoryOptions = useMemo(
    () =>
      expenseCategoryOptions(
        20,
        [...new Set(monthExpenses.filter((e) => e.type !== "allocation").map((e) => e.category))].sort(),
      ),
    [monthExpenses],
  );

  const onSubmitExpense = async (data: ExpenseFormData, editingId?: string) => {
    const amount = parseInt(data.amount.replace(/\D/g, ""), 10);
    const isBank = accounts.some((a) => a.id === data.accountId);
    if (editingId) {
      try {
        await editExpense(editingId, {
          date: data.date,
          amount,
          category: data.category as ExpenseCategory,
          accountId: data.accountId,
          accountType: isBank ? "bank" : "credit_card",
          note: data.note || "",
        });
        toast.success("Expense updated", `${formatCurrency(amount)} · ${categoryLabel(data.category)}`);
        return true;
      } catch (err) {
        if (err instanceof Error && err.message === "billed") {
          toast.error("Already on a card statement", "This charge was billed, so it can't be edited here.");
        } else {
          toast.error("Couldn't update expense", "Please try again.");
        }
        return false;
      }
    }
    try {
      await addExpense({
        id: crypto.randomUUID(),
        date: data.date,
        amount,
        category: data.category as ExpenseCategory,
        accountId: data.accountId,
        accountType: isBank ? "bank" : "credit_card",
        note: data.note || "",
        type: "manual",
        createdAt: new Date().toISOString(),
      });
      toast.success("Expense logged", `${formatCurrency(amount)} · ${categoryLabel(data.category)}`);
      return true;
    } catch {
      toast.error("Couldn't log expense", "Please try again.");
      return false;
    }
  };

  const handleDelete = async (e: Expense) => {
    const isAllocation = e.type === "allocation";
    const ok = await confirmDialog({
      title: isAllocation ? "Delete this allocation record?" : "Delete this expense?",
      description: isAllocation
        ? `${formatCurrency(e.amount)} will be refunded to the source account. The allocation in Budget stays marked as distributed, and the target bucket balance isn't changed.`
        : e.accountType === "bank"
          ? `${formatCurrency(e.amount)} will be removed and refunded to the account. This can't be undone.`
          : `${formatCurrency(e.amount)} will be removed from the card's current cycle. If it's already on a statement, the statement isn't changed. This can't be undone.`,
    });
    if (!ok) return;
    try {
      await deleteExpense(e.id);
      if (selectedId === e.id) setDrawer(null);
      toast.success(isAllocation ? "Allocation record deleted" : "Expense deleted", formatCurrency(e.amount));
    } catch {
      toast.error("Couldn't delete", "Please try again.");
    }
  };

  const hasFilters = !!query || !!categoryFilter || typeFilter !== "all";
  const monthLabel = format(parseISO(`${selectedMonth}-01`), "MMMM yyyy");

  // Allocation records and posted recurring bills stay in sync with Budget / Bills, so they're read-only.
  const editBlockedReason = (e: Expense) =>
    e.type === "allocation"
      ? "Allocation records come from Budget and can't be edited. Delete it here to refund the source account."
      : subscriptions.some((s) => s.postedExpenseId === e.id) || e.note.startsWith("Recurring:")
        ? "Posted from Bills. Delete it to un-post the bill, then edit the bill and post it again."
        : undefined;

  const drawerState: ExpenseDrawerState =
    drawer === "add"
      ? { mode: "add" }
      : selected && drawer?.edit
        ? { mode: "edit", expense: selected }
        : selected
          ? { mode: "view", expense: selected, paidFrom: accountName(selected), editBlockedReason: editBlockedReason(selected) }
          : null;
  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-8 @container">
      {/* Header */}
      <PageHeader
        title="Spending"
        description={<>Everything that left your accounts in {monthLabel}.</>}
        actions={
          <>
            <MonthSelector value={selectedMonth} onChange={setSelectedMonth} />
          <button
            type="button"
            onClick={() => setDrawer("add")}
            className={headerActionClass()}
          >
            <Plus className="h-4 w-4" />
            Log expense
          </button>
          </>
        }
      />

      {/* Summary */}
      <section
        aria-label="Monthly spending summary"
        className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="flex flex-col justify-between gap-4">
          <div>
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Total spent</span>
            <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
              {formatCurrency(stats.total)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-md bg-gray-50 px-3.5 py-2.5 dark:bg-gray-800/60">
              <p className="text-xs text-gray-500 dark:text-gray-400">Transactions</p>
              <p className="text-base font-bold text-gray-900 tabular-nums dark:text-white">{stats.count}</p>
            </div>
            <div className="rounded-md bg-gray-50 px-3.5 py-2.5 dark:bg-gray-800/60">
              <p className="text-xs text-gray-500 dark:text-gray-400">Avg per transaction</p>
              <p className="text-base font-bold text-gray-900 tabular-nums dark:text-white">{formatCurrency(stats.avg)}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 border-t border-gray-100 pt-5 @3xl:border-l @3xl:border-t-0 @3xl:pl-8 @3xl:pt-0 dark:border-gray-800">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Top category</span>
              {stats.top && (
                <span className="text-xs font-semibold text-gray-900 tabular-nums dark:text-white">
                  {Math.round(stats.topShare)}% of spend
                </span>
              )}
            </div>
            {stats.top ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-base font-semibold text-gray-900 dark:text-white">
                    <CategoryIllustration category={stats.top[0]} size={32} />
                    {categoryLabel(stats.top[0])}
                  </span>
                  <span className="text-base font-bold text-rose-600 tabular-nums dark:text-rose-400">
                    {formatCurrency(stats.top[1])}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all duration-500"
                    style={{ width: `${Math.min(stats.topShare, 100)}%` }}
                  />
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-400">No spending yet this month.</p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-md bg-primary-50/60 px-3.5 py-2.5 text-xs dark:bg-primary-900/20">
            <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
              <ArrowRightLeft className="h-3.5 w-3.5 text-primary-500" />
              {plural(stats.allocationCount, "allocation transfer")}
            </span>
            <span className="font-semibold text-primary-600 tabular-nums dark:text-primary-300">
              {formatCurrency(stats.allocationTotal)}
            </span>
          </div>
        </div>
      </section>

      {/* Filters */}
      <FilterBar
        search={<SearchInput value={query} onChange={setQuery} placeholder="Search note, category, account" aria-label="Search transactions" />}
      >
        <SegmentedControl
          aria-label="Transaction type"
          className="md:w-fit"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: "all", label: "All" },
            { value: "manual", label: "Expenses" },
            { value: "allocation", label: "Allocations" },
          ]}
        />
        <div className="w-full sm:w-52">
          <Select
            aria-label="Filter by category"
            size="sm"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={categoryOptions}
            emptyOption="All categories"
          />
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategoryFilter("");
              setTypeFilter("all");
            }}
            className="inline-flex h-10 items-center gap-1.5 self-start rounded-lg px-3 text-sm font-semibold text-gray-500 hover:bg-gray-100 hover:text-gray-900 md:self-auto dark:hover:bg-gray-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
            Clear
          </button>
        )}
      </FilterBar>

      {/* List */}
      <section
        aria-label="Transaction history"
        className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
      >
        {groups.length === 0 ? (
          <EmptyState
            title={hasFilters ? "No matching transactions" : `No transactions in ${monthLabel}`}
            description={hasFilters ? "Try a different search or clear the filters." : "Log your first expense to start tracking this month."}
            illustration={hasFilters ? "search" : "transactions"}
            action={
              hasFilters ? undefined : (
                <button type="button" onClick={() => setDrawer("add")} className={emptyPrimaryBtn}>
                  <Plus className="h-4 w-4" />
                  Log expense
                </button>
              )
            }
          />
        ) : (
          groups.map((g) => (
            <div key={g.day}>
              <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-2 text-xs md:px-5 dark:border-gray-800 dark:bg-gray-800/40">
                <span className="font-semibold text-gray-700 dark:text-gray-300">
                  {format(parseISO(g.day), "EEEE, d MMM")}
                </span>
                {g.spent > 0 && (
                  <span className="text-gray-500 tabular-nums dark:text-gray-400">− {formatCurrency(g.spent)}</span>
                )}
              </div>
              <ul className="divide-y divide-gray-50 dark:divide-gray-800">
                {g.items.map((e) => {
                  const isAllocation = e.type === "allocation";
                  const acc = accountName(e);
                  const isSelected = selectedId === e.id;
                  return (
                    <li
                      key={e.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`View ${expenseTitle(e)}`}
                      onClick={() => setDrawer({ id: e.id, edit: false })}
                      onKeyDown={(ev) => {
                        if (ev.target !== ev.currentTarget) return;
                        if (ev.key === "Enter" || ev.key === " ") {
                          ev.preventDefault();
                          setDrawer({ id: e.id, edit: false });
                        }
                      }}
                      className={`group flex cursor-pointer items-center gap-3.5 px-4 py-3.5 outline-none transition-colors focus-visible:bg-gray-50 md:px-5 dark:focus-visible:bg-gray-800/40 ${
                        isSelected ? "bg-primary-50/50 dark:bg-primary-900/15" : "hover:bg-gray-50/60 dark:hover:bg-gray-800/40"
                      }`}
                    >
                      <CategoryIllustration category={illustrationCategory(e)} size={40} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                          {expenseTitle(e)}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-gray-500 dark:text-gray-400">
                          <span>{isAllocation ? `Allocation · ${categoryLabel(e.category)}` : categoryLabel(e.category)}</span>
                          <span>·</span>
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            {acc.bank && <BankLogo name={acc.bank} size={14} />}
                            <span className="truncate">{acc.label}</span>
                          </span>
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-sm font-semibold tabular-nums ${
                          isAllocation ? "text-primary-600 dark:text-primary-300" : "text-gray-900 dark:text-white"
                        }`}
                      >
                        {isAllocation ? "" : "− "}
                        {formatCurrency(e.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleDelete(e);
                        }}
                        aria-label={`Delete ${expenseTitle(e)}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 dark:hover:bg-rose-900/20"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </section>
      </div>

      <ExpenseDrawer
        state={drawerState}
        onClose={() => setDrawer(null)}
        onSubmit={onSubmitExpense}
        onEdit={(e) => setDrawer({ id: e.id, edit: true })}
        onBackToView={(e) => setDrawer({ id: e.id, edit: false })}
        onDelete={handleDelete}
      />

      {/* Mobile sticky action */}
      <MobileActionBar>
        <button
          type="button"
          onClick={() => setDrawer("add")}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
        >
          <Plus className="h-5 w-5" />
          Log expense
        </button>
      </MobileActionBar>
    </div>
  );
};
