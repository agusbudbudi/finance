import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO, subMonths } from "date-fns";
import { AlertCircle, Check, CheckCircle2, ChevronRight, Circle, Copy, Edit2, Plus, Trash2, X } from "lucide-react";
import { useBudgetStore } from "../stores/useBudgetStore";
import { useAccountsStore } from "../stores/useAccountsStore";
import { useExpenseStore } from "../stores/useExpenseStore";
import { useProfileStore } from "../stores/useProfileStore";
import { Allocation, AllocationCategory } from "../types/budget";
import { Expense, ExpenseCategory } from "../types/expense";
import { CATEGORY_LABELS, EXPENSE_CATEGORIES } from "../utils/constants";
import { formatCurrency } from "../utils/formatters";
import { toLimitKey } from "../utils/categories";
import { MonthSelector } from "../components/common/MonthSelector";
import { BankLogo } from "../components/common/BankLogo";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { toast } from "../components/common/Toast";
import { AllocationDrawer } from "../components/planner/AllocationDrawer";
import { ConfirmDistributeDrawer } from "../components/planner/ConfirmDistributeDrawer";
import { EditIncomeDrawer } from "../components/planner/EditIncomeDrawer";
import { EmptyState } from "../components/common/EmptyState";
import { MobileActionBar, PageHeader } from "../components/common/layout";
import { SegmentedControl } from "../components/common/SegmentedControl";
import { plural } from "../utils/plural";
import { headerActionClass } from "../components/common/Button";


export const MonthlyPlanner = () => {
  const { updateProfile } = useProfileStore();
  const {
    budgets,
    completeAllocation,
    updateAllocation,
    addAllocation,
    deleteAllocation,
    updateBudget,
    setCurrentBudget,
    ensureMonthExists,
    duplicateAllocationsFromMonth,
  } = useBudgetStore();
  const { accounts, getAccountById } = useAccountsStore();
  const { expenses, addExpense } = useExpenseStore();

  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7),
  );
  const [activeTab, setActiveTab] = useState<"allocations" | "limits">(
    "allocations",
  );

  // Drawer & Modals
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"view" | "edit">("edit");
  const [activeAlloc, setActiveAlloc] = useState<Allocation | null>(null);
  const [pendingDistribute, setPendingDistribute] = useState<Allocation | null>(
    null,
  );
  const [isDistributing, setIsDistributing] = useState(false);
  const [distributeFromView, setDistributeFromView] = useState(false);
  const [isIncomeDrawerOpen, setIsIncomeDrawerOpen] = useState(false);
  const [targetBucketError, setTargetBucketError] = useState<string | null>(
    null,
  );

  // Spending limit inline editing
  const [editingCatKey, setEditingCatKey] = useState<string | null>(null);
  const [editingCatAmount, setEditingCatAmount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const budget = await ensureMonthExists(selectedMonth);
      if (!cancelled && budget) {
        setCurrentBudget(budget);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedMonth, ensureMonthExists, setCurrentBudget]);

  const activeBudget = useMemo(
    () => budgets.find((b) => b.month === selectedMonth),
    [budgets, selectedMonth],
  );

  const prevMonth = useMemo(
    () => format(subMonths(parseISO(`${selectedMonth}-01`), 1), "yyyy-MM"),
    [selectedMonth],
  );
  const prevBudget = useMemo(
    () => budgets.find((b) => b.month === prevMonth),
    [budgets, prevMonth],
  );

  const salaryAccount = useMemo(
    () => accounts.find((acc) => acc.isSalaryAccount),
    [accounts],
  );

  const liveDrawerAlloc = useMemo(() => {
    if (!activeAlloc || !activeBudget) return activeAlloc;
    return (
      activeBudget.allocations.find((a) => a.id === activeAlloc.id) ??
      activeAlloc
    );
  }, [activeAlloc, activeBudget]);

  // Actual spending per normalized category for selectedMonth
  const actualByCategory = useMemo(() => {
    const map = new Map<string, number>();
    expenses
      .filter((e) => e.date.startsWith(selectedMonth) && e.type !== "allocation")
      .forEach((e) => {
        const key = toLimitKey(e.category);
        map.set(key, (map.get(key) || 0) + e.amount);
      });
    return map;
  }, [expenses, selectedMonth]);

  if (!activeBudget) {
    return (
      <div className="py-20 text-center text-sm text-gray-500 dark:text-gray-400">
        Loading budget strategy for {selectedMonth}...
      </div>
    );
  }

  const monthLabel = format(parseISO(`${selectedMonth}-01`), "MMMM yyyy");
  const prevMonthName = format(parseISO(`${prevMonth}-01`), "MMMM");

  const allocations = activeBudget.allocations ?? [];
  const income = activeBudget.income ?? {
    total: 0,
    salary: 0,
    freelance: 0,
    other: 0,
  };

  const totalAllocated = allocations.reduce((sum, a) => sum + a.amount, 0);
  const totalDistributed = allocations
    .filter((a) => a.isCompleted)
    .reduce((sum, a) => sum + a.amount, 0);
  const remainingToAllocate = income.total - totalAllocated;
  const distributionPct =
    totalAllocated > 0 ? (totalDistributed / totalAllocated) * 100 : 0;

  const completedItems = allocations.filter((a) => a.isCompleted).length;
  const pendingItems = allocations.length - completedItems;

  const categoryLimits = EXPENSE_CATEGORIES.map((key) => {
    const cfg = activeBudget.expenses?.[key] || { budget: 0, spent: 0 };
    const actualSpent = actualByCategory.get(key) ?? cfg.spent ?? 0;
    return {
      key,
      label: CATEGORY_LABELS[key] || key,
      budget: cfg.budget || 0,
      spent: actualSpent,
    };
  });

  const totalExpenseBudget = categoryLimits.reduce((s, c) => s + c.budget, 0);
  const totalExpenseSpent = categoryLimits.reduce((s, c) => s + c.spent, 0);

  // Handlers
  const openAddDrawer = () => {
    setDrawerMode("edit");
    setActiveAlloc(null);
    setIsIncomeDrawerOpen(false);
    setIsDrawerOpen(true);
  };

  const openViewDrawer = (alloc: Allocation) => {
    setDrawerMode("view");
    setActiveAlloc(alloc);
    setIsIncomeDrawerOpen(false);
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (alloc: Allocation) => {
    setDrawerMode("edit");
    setActiveAlloc(alloc);
    setTargetBucketError(null);
    setIsIncomeDrawerOpen(false);
    setIsDrawerOpen(true);
  };

  const handleRequestDistribute = (alloc: Allocation) => {
    if (alloc.isCompleted) return;
    if (!alloc.toAccount) {
      setTargetBucketError(alloc.id);
      toast.error(
        "Target bucket required",
        "Edit this allocation and select a destination bucket first.",
      );
      return;
    }
    setTargetBucketError(null);
    // The confirm step replaces the allocation drawer (one side panel at a time).
    setDistributeFromView(isDrawerOpen && liveDrawerAlloc?.id === alloc.id);
    setIsDrawerOpen(false);
    setIsIncomeDrawerOpen(false);
    setPendingDistribute(alloc);
  };

  const closeDistribute = () => {
    const back = distributeFromView && pendingDistribute ? pendingDistribute : null;
    setPendingDistribute(null);
    setDistributeFromView(false);
    if (back) openViewDrawer(back);
  };

  const handleConfirmDistribute = async () => {
    if (!pendingDistribute || isDistributing) return;
    if (!salaryAccount) {
      toast.error(
        "No primary salary account",
        "Assign a primary salary account in Accounts first.",
      );
      closeDistribute();
      return;
    }

    setIsDistributing(true);
    try {
      const newExpense: Expense = {
        id: crypto.randomUUID(),
        date: new Date().toISOString(),
        amount: pendingDistribute.amount,
        category: pendingDistribute.category as ExpenseCategory,
        accountId: salaryAccount.id,
        accountType: "bank",
        note: `Monthly Allocation: ${pendingDistribute.name}`,
        type: "allocation",
        createdAt: new Date().toISOString(),
      };
      // addExpense already deducts the amount from the salary (bank) account.
      await addExpense(newExpense);

      // Credit the target using the *fresh* balance. If target === salary account,
      // this restores the deduction above, so no money moves (net zero).
      const accountsStore = useAccountsStore.getState();
      const targetAcc = accountsStore.getAccountById(pendingDistribute.toAccount);
      if (targetAcc) {
        await accountsStore.updateAccount(targetAcc.id, {
          balance: targetAcc.balance + pendingDistribute.amount,
        });
      }

      await completeAllocation(activeBudget.id, pendingDistribute.id);
      toast.success(
        "Allocation distributed",
        `${pendingDistribute.name} · ${formatCurrency(pendingDistribute.amount)}`,
      );
      closeDistribute();
    } catch {
      toast.error("Couldn't complete distribution", "Please try again.");
    } finally {
      setIsDistributing(false);
    }
  };

  const handleSaveAllocation = async (
    payload: {
      name: string;
      category: AllocationCategory;
      amount: number;
      toAccount: string;
    },
    existingId?: string,
  ) => {
    if (existingId) {
      await updateAllocation(activeBudget.id, existingId, payload);
    } else {
      await addAllocation(activeBudget.id, {
        id: crypto.randomUUID(),
        ...payload,
        isCompleted: false,
        completedAt: null,
      });
    }
  };

  const handleDeleteAllocation = async (alloc: Allocation) => {
    const ok = await confirmDialog({
      title: `Delete "${alloc.name}"?`,
      description: "This planned allocation item will be removed.",
    });
    if (!ok) return;
    try {
      await deleteAllocation(activeBudget.id, alloc.id);
      toast.success("Allocation deleted", alloc.name);
    } catch {
      toast.error("Couldn't delete allocation", "Please try again.");
    }
  };

  const handleSaveIncome = async (salary: number, other: number) => {
    try {
      await updateBudget(activeBudget.id, {
        income: {
          ...income,
          salary,
          other,
          total: salary + income.freelance + other,
        },
      });
      await updateProfile({ monthlySalary: salary });
      toast.success("Monthly income updated", formatCurrency(salary + income.freelance + other));
    } catch {
      toast.error("Couldn't update income", "Please try again.");
    }
  };

  const handleSaveCategoryLimit = async (key: string) => {
    const currentExpenses = activeBudget.expenses || {};
    const existing = currentExpenses[key] || { budget: 0, spent: 0 };
    try {
      await updateBudget(activeBudget.id, {
        expenses: {
          ...currentExpenses,
          [key]: {
            ...existing,
            budget: editingCatAmount,
          },
        },
      });
      toast.success(
        "Category limit updated",
        `${CATEGORY_LABELS[key] || key} · ${formatCurrency(editingCatAmount)}`,
      );
      setEditingCatKey(null);
    } catch {
      toast.error("Couldn't update limit", "Please try again.");
    }
  };

  const handleImportPrevMonth = async () => {
    if (!prevBudget || prevBudget.allocations.length === 0) {
      toast.error(
        `No allocations in ${prevMonthName}`,
        "Nothing to import from the previous month.",
      );
      return;
    }
    try {
      await duplicateAllocationsFromMonth(prevMonth, selectedMonth);
      toast.success(
        "Allocations imported",
        `Copied ${plural(prevBudget.allocations.length, "item")} from ${prevMonthName}`,
      );
    } catch {
      toast.error("Couldn't import allocations", "Please try again.");
    }
  };

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-8 @container">
        {/* Header */}
        <PageHeader
          title="Budget"
          description={<>Plan salary distributions and category limits for {monthLabel}.</>}
          actions={
            <>
              <MonthSelector value={selectedMonth} onChange={setSelectedMonth} />
            <button
              type="button"
              onClick={openAddDrawer}
              className={headerActionClass()}
            >
              <Plus className="h-4 w-4" />
              Add allocation
            </button>
            </>
          }
        />

        {/* Contextual Alerts */}
        {!salaryAccount && accounts.length > 0 && (
          <Link
            to="/accounts"
            className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 transition-colors hover:bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30 dark:hover:bg-amber-950/50"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  Missing primary salary account
                </p>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                  Designate one bucket as your primary salary account to enable distribution transfers.
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-amber-500" />
          </Link>
        )}

        {remainingToAllocate < 0 && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/50 dark:bg-rose-950/30"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                Over-allocated by {formatCurrency(Math.abs(remainingToAllocate))}
              </p>
              <p className="text-xs text-rose-800/80 dark:text-rose-300/80">
                Your planned allocations exceed your total monthly income of{" "}
                {formatCurrency(income.total)}.
              </p>
            </div>
          </div>
        )}

        {/* Summary Card: Income + Distribution Progress */}
        <section
          aria-label="Budget summary"
          className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
        >
          {/* Left: Monthly Income */}
          <div className="flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  Monthly income
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    setIsIncomeDrawerOpen(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit income
                </button>
              </div>

              <span className="text-3xl font-bold tracking-tight text-emerald-600 tabular-nums md:text-4xl dark:text-emerald-400">
                {formatCurrency(income.total)}
              </span>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                <span>
                  Salary{" "}
                  <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">
                    {formatCurrency(income.salary)}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Side income{" "}
                  <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">
                    {formatCurrency(income.freelance)}
                  </strong>
                </span>
                {income.other > 0 && (
                  <>
                    <span>·</span>
                    <span>
                      Other{" "}
                      <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">
                        {formatCurrency(income.other)}
                      </strong>
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md bg-gray-50 px-3.5 py-2.5 text-xs dark:bg-gray-800/60">
              <span className="text-gray-500 dark:text-gray-400">
                Source salary bucket
              </span>
              {salaryAccount ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-gray-900 dark:text-white">
                  <BankLogo name={salaryAccount.bank} size={16} />
                  {salaryAccount.name}
                </span>
              ) : (
                <Link
                  to="/accounts"
                  className="font-semibold text-amber-600 hover:underline dark:text-amber-400"
                >
                  Assign in Accounts →
                </Link>
              )}
            </div>
          </div>

          {/* Right: Allocation Progress */}
          <div className="flex flex-col justify-between gap-4 border-t border-gray-100 pt-5 @3xl:border-l @3xl:border-t-0 @3xl:pl-8 @3xl:pt-0 dark:border-gray-800">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  Planned
                </span>
                <span className="whitespace-nowrap text-base font-bold text-gray-900 tabular-nums md:text-lg dark:text-white">
                  {formatCurrency(totalAllocated)}
                </span>
                <span className="text-[11px] text-gray-400">
                  {pendingItems} pending
                </span>
              </div>

              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  Distributed
                </span>
                <span className="whitespace-nowrap text-base font-bold text-emerald-600 tabular-nums md:text-lg dark:text-emerald-400">
                  {formatCurrency(totalDistributed)}
                </span>
                <span className="text-[11px] text-gray-400">
                  {completedItems} done
                </span>
              </div>

              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  Buffer
                </span>
                <span
                  className={`whitespace-nowrap text-base font-bold tabular-nums md:text-lg ${
                    remainingToAllocate < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-gray-900 dark:text-white"
                  }`}
                >
                  {formatCurrency(remainingToAllocate)}
                </span>
                <span className="text-[11px] text-gray-400">Unallocated</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>Distribution progress</span>
                <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
                  {Math.round(distributionPct)}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${Math.min(distributionPct, 100)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
              <span>Monthly category spending limits</span>
              <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
                {formatCurrency(totalExpenseSpent)} /{" "}
                {formatCurrency(totalExpenseBudget)}
              </span>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <SegmentedControl
          mode="tabs"
          aria-label="Strategy sections"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "allocations", label: `Distribution checklist (${allocations.length})` },
            { value: "limits", label: `Spending limits (${categoryLimits.length})` },
          ]}
        />

        {/* Tab 1: Distribution Checklist */}
        {activeTab === "allocations" && (
          <section
            aria-label="Distribution checklist"
            className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-xs md:px-5 dark:border-gray-800 dark:bg-gray-800/40">
              <span className="font-semibold text-gray-700 dark:text-gray-300">
                Allocations · {completedItems} of {allocations.length} completed
              </span>
              {allocations.length === 0 &&
                prevBudget &&
                prevBudget.allocations.length > 0 && (
                  <button
                    type="button"
                    onClick={handleImportPrevMonth}
                    className="inline-flex items-center gap-1.5 font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Import from {prevMonthName}
                  </button>
                )}
            </div>

            {allocations.length === 0 ? (
              <EmptyState
                illustration="target"
                title={<>No allocations for {monthLabel}</>}
                description="Add planned transfers for savings, family support, emergency fund, or investments."
                action={
                  <>
                    <button
                    type="button"
                    onClick={openAddDrawer}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary-500 px-4 text-sm font-semibold text-white hover:bg-primary-600"
                  >
                    <Plus className="h-4 w-4" />
                    Add allocation
                  </button>
                  {prevBudget && prevBudget.allocations.length > 0 && (
                    <button
                      type="button"
                      onClick={handleImportPrevMonth}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-200 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
                    >
                      <Copy className="h-4 w-4" />
                      Import from {prevMonthName}
                    </button>
                  )}
                  </>
                }
              />
            ) : (
              <ul className="divide-y divide-gray-50 dark:divide-gray-800">
                {allocations.map((alloc) => {
                  const targetAcc = getAccountById(alloc.toAccount);
                  const pctIncome =
                    income.total > 0 ? (alloc.amount / income.total) * 100 : null;
                  const isSelected =
                    isDrawerOpen && liveDrawerAlloc?.id === alloc.id;

                  return (
                    <li
                      key={alloc.id}
                      onClick={() => openViewDrawer(alloc)}
                      className={`flex cursor-pointer flex-col gap-3 px-4 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between md:px-5 ${
                        isSelected
                          ? "bg-primary-50/50 dark:bg-primary-900/15"
                          : alloc.isCompleted
                            ? "bg-emerald-50/30 hover:bg-emerald-50/50 dark:bg-emerald-950/10 dark:hover:bg-emerald-950/20"
                            : "hover:bg-gray-50/60 dark:hover:bg-gray-800/40"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRequestDistribute(alloc);
                          }}
                          disabled={alloc.isCompleted}
                          aria-label={
                            alloc.isCompleted
                              ? `${alloc.name} distributed`
                              : `Distribute ${alloc.name}`
                          }
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                            alloc.isCompleted
                              ? "cursor-default bg-emerald-500 text-white"
                              : "border border-gray-200 bg-white text-gray-400 hover:border-primary-500 hover:bg-primary-50 hover:text-primary-600 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-primary-500 dark:hover:bg-primary-900/30"
                          }`}
                        >
                          {alloc.isCompleted ? (
                            <CheckCircle2 className="h-5 w-5" />
                          ) : (
                            <Circle className="h-5 w-5" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              className={`truncate text-sm font-semibold ${
                                alloc.isCompleted
                                  ? "text-emerald-900 line-through dark:text-emerald-200"
                                  : "text-gray-900 dark:text-white"
                              }`}
                            >
                              {alloc.name}
                            </h3>
                            {pctIncome !== null && (
                              <span className="rounded bg-primary-50 px-1.5 py-0.5 text-[11px] font-semibold text-primary-600 tabular-nums dark:bg-primary-900/30 dark:text-primary-300">
                                {pctIncome.toFixed(1)}%
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                            <span>
                              {CATEGORY_LABELS[alloc.category] || alloc.category}
                            </span>
                            <span>·</span>
                            {targetAcc ? (
                              <span className="inline-flex items-center gap-1.5">
                                <BankLogo name={targetAcc.bank} size={14} />
                                {targetAcc.bank} · {targetAcc.name}
                              </span>
                            ) : alloc.toAccount ? (
                              <span>{alloc.toAccount}</span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                                <AlertCircle className="h-3.5 w-3.5" />
                                Target bucket required
                              </span>
                            )}
                          </div>

                          {targetBucketError === alloc.id && (
                            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                              Select a target bucket before distributing.
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <span
                          className={`text-base font-bold tabular-nums ${
                            alloc.isCompleted
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-gray-900 dark:text-white"
                          }`}
                        >
                          {formatCurrency(alloc.amount)}
                        </span>

                        {!alloc.isCompleted && (
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => openEditDrawer(alloc)}
                              aria-label={`Edit ${alloc.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAllocation(alloc)}
                              aria-label={`Delete ${alloc.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* Tab 2: Category Spending Limits */}
        {activeTab === "limits" && (
          <section
            aria-label="Category spending limits"
            className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-xs md:px-5 dark:border-gray-800 dark:bg-gray-800/40">
              <span className="font-semibold text-gray-700 dark:text-gray-300">
                Monthly expense limits
              </span>
              <span className="text-gray-500 tabular-nums">
                Total {formatCurrency(totalExpenseBudget)}
              </span>
            </div>

            <ul className="divide-y divide-gray-50 dark:divide-gray-800">
              {categoryLimits.map((cat) => {
                const isEditing = editingCatKey === cat.key;
                const pctUsed =
                  cat.budget > 0 ? (cat.spent / cat.budget) * 100 : 0;
                const isOver = cat.budget > 0 && cat.spent > cat.budget;

                return (
                  <li key={cat.key} className="flex flex-col gap-2.5 px-4 py-4 md:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-gray-900 dark:text-white">
                          {cat.label}
                        </p>
                        <p className="text-xs text-gray-500 tabular-nums dark:text-gray-400">
                          Spent {formatCurrency(cat.spent)}
                          {cat.budget > 0
                            ? ` of ${formatCurrency(cat.budget)} (${pctUsed.toFixed(0)}%)`
                            : " · No limit set"}
                        </p>
                      </div>

                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <div className="flex h-9 w-40 items-center gap-1.5 rounded-md border border-primary-400 bg-white px-2.5 dark:bg-gray-900">
                            <span className="text-xs font-semibold text-gray-400">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              autoFocus
                              value={
                                editingCatAmount
                                  ? editingCatAmount.toLocaleString("id-ID")
                                  : ""
                              }
                              onChange={(e) =>
                                setEditingCatAmount(
                                  Number(e.target.value.replace(/\D/g, "")) ||
                                    0,
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleSaveCategoryLimit(cat.key);
                                } else if (e.key === "Escape") {
                                  setEditingCatKey(null);
                                }
                              }}
                              className="w-full bg-transparent text-sm font-semibold text-gray-900 outline-none dark:text-white"
                              placeholder="0"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSaveCategoryLimit(cat.key)}
                            aria-label="Save limit"
                            className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-500 text-white hover:bg-primary-600"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatKey(null)}
                            aria-label="Cancel editing limit"
                            className="flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:border-gray-700 dark:hover:bg-gray-800 dark:hover:text-white"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatKey(cat.key);
                            setEditingCatAmount(cat.budget);
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 px-3 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                        >
                          <Edit2 className="h-3.5 w-3.5 text-gray-400" />
                          {cat.budget > 0
                            ? formatCurrency(cat.budget)
                            : "Set limit"}
                        </button>
                      )}
                    </div>

                    {cat.budget > 0 && (
                      <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isOver
                              ? "bg-rose-500"
                              : pctUsed >= 85
                                ? "bg-amber-500"
                                : "bg-primary-500"
                          }`}
                          style={{ width: `${Math.min(pctUsed, 100)}%` }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Mobile Sticky Action Bar */}
        <MobileActionBar>
          <button
            type="button"
            onClick={openAddDrawer}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
          >
            <Plus className="h-5 w-5" />
            Add allocation
          </button>
        </MobileActionBar>
      </div>

      <AllocationDrawer
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setActiveAlloc(null);
        }}
        allocation={liveDrawerAlloc}
        mode={drawerMode}
        accounts={accounts}
        totalIncome={income.total}
        onSave={handleSaveAllocation}
        onDelete={(alloc) => deleteAllocation(activeBudget.id, alloc.id)}
        onDistribute={(alloc) => handleRequestDistribute(alloc)}
      />

      <ConfirmDistributeDrawer
        allocation={pendingDistribute}
        salaryAccount={salaryAccount}
        targetAccount={
          pendingDistribute
            ? getAccountById(pendingDistribute.toAccount)
            : undefined
        }
        onClose={closeDistribute}
        onConfirm={handleConfirmDistribute}
        isSubmitting={isDistributing}
      />

      <EditIncomeDrawer
        isOpen={isIncomeDrawerOpen}
        onClose={() => setIsIncomeDrawerOpen(false)}
        salary={income.salary}
        freelance={income.freelance}
        other={income.other}
        onSave={handleSaveIncome}
      />
    </div>
  );
};
