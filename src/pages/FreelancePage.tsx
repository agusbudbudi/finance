import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Briefcase, CheckCircle2, Plus, Trash2, X, Zap } from "lucide-react";
import { useFreelanceStore } from "../stores/useFreelanceStore";
import { useAccountsStore } from "../stores/useAccountsStore";
import { FreelanceAllocation, FreelanceIncome } from "../types/freelance";
import { formatCurrency } from "../utils/formatters";
import { BankLogo } from "../components/common/BankLogo";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { toast } from "../components/common/Toast";
import {
  CATEGORY_BADGE_STYLES,
  INCOME_STREAM_CATEGORIES,
  IncomeStreamDrawer,
} from "../components/freelance/IncomeStreamDrawer";
import { AllocateIncomeDrawer } from "../components/freelance/AllocateIncomeDrawer";
import { EmptyState } from "../components/common/EmptyState";
import { FilterBar, MobileActionBar, PageHeader } from "../components/common/layout";
import { SearchInput } from "../components/common/form";
import { headerActionClass } from "../components/common/Button";
import { SegmentedControl } from "../components/common/SegmentedControl";

const CATEGORY_COLORS: Record<FreelanceIncome["category"], string> = {
  Freelance: "#3069fe",
  Bonus: "#8b5cf6",
  THR: "#f59e0b",
  Other: "#64748b",
};

export const FreelancePage = () => {
  const { incomes, addIncome, allocateIncome, deleteIncome } =
    useFreelanceStore();
  const { accounts } = useAccountsStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "allocated"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<
    FreelanceIncome["category"] | null
  >(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [viewingIncome, setViewingIncome] = useState<FreelanceIncome | null>(
    null,
  );
  // Allocating replaces the income drawer (one side panel at a time); opened from the detail
  // view, closing it returns there.
  const [allocating, setAllocating] = useState<{ id: string; fromView: boolean } | null>(null);
  const allocatingIncome = allocating ? incomes.find((i) => i.id === allocating.id) ?? null : null;
  const startAllocate = (income: FreelanceIncome, fromView: boolean) => {
    setIsDrawerOpen(false);
    setAllocating({ id: income.id, fromView });
  };
  const closeAllocate = () => {
    const back = allocating?.fromView ? allocatingIncome : null;
    setAllocating(null);
    if (back) {
      setViewingIncome(back);
      setIsDrawerOpen(true);
    }
  };

  const liveViewingIncome = useMemo(
    () =>
      viewingIncome
        ? incomes.find((i) => i.id === viewingIncome.id) ?? viewingIncome
        : null,
    [incomes, viewingIncome],
  );

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const stats = useMemo(() => {
    const totalIncome = incomes.reduce((sum, i) => sum + i.amount, 0);
    const totalProjects = incomes.length;
    const avgIncome = totalProjects > 0 ? totalIncome / totalProjects : 0;

    const yearlyIncomes = incomes.filter(
      (i) => new Date(i.date).getFullYear() === currentYear,
    );
    const yearlyIncomeTotal = yearlyIncomes.reduce(
      (sum, i) => sum + i.amount,
      0,
    );
    const monthlyAvg = currentMonth > 0 ? yearlyIncomeTotal / currentMonth : 0;

    const pendingItems = incomes.filter((i) => i.status === "pending");
    const allocatedItems = incomes.filter(
      (i) => i.status === "allocated" || i.status === "completed",
    );

    const byCategory = INCOME_STREAM_CATEGORIES.map((cat) => {
      const amount = incomes
        .filter((i) => i.category === cat)
        .reduce((s, i) => s + i.amount, 0);
      return {
        category: cat,
        amount,
        percentage: totalIncome > 0 ? (amount / totalIncome) * 100 : 0,
        color: CATEGORY_COLORS[cat],
      };
    })
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    return {
      totalIncome,
      totalProjects,
      avgIncome,
      yearlyIncomeTotal,
      yearlyCount: yearlyIncomes.length,
      monthlyAvg,
      pendingCount: pendingItems.length,
      pendingAmount: pendingItems.reduce((s, i) => s + i.amount, 0),
      allocatedCount: allocatedItems.length,
      byCategory,
    };
  }, [incomes, currentYear, currentMonth]);

  const filteredIncomes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...incomes]
      .filter((inc) => {
        const isAllocated =
          inc.status === "allocated" || inc.status === "completed";
        const matchesStatus =
          statusFilter === "all"
            ? true
            : statusFilter === "pending"
              ? inc.status === "pending"
              : isAllocated;
        const matchesCat = categoryFilter
          ? inc.category === categoryFilter
          : true;
        const matchesQuery =
          !q ||
          inc.client.toLowerCase().includes(q) ||
          inc.project.toLowerCase().includes(q) ||
          inc.category.toLowerCase().includes(q);
        return matchesStatus && matchesCat && matchesQuery;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [incomes, statusFilter, categoryFilter, searchQuery]);

  const openAdd = () => {
    setViewingIncome(null);
    setIsDrawerOpen(true);
  };

  const openView = (income: FreelanceIncome) => {
    setViewingIncome(income);
    setIsDrawerOpen(true);
  };

  const handleDelete = async (income: FreelanceIncome) => {
    const ok = await confirmDialog({
      title: "Delete this income entry?",
      description: `${income.client} (${formatCurrency(income.amount)}) will be removed and monthly budget totals updated.`,
    });
    if (!ok) return;
    try {
      await deleteIncome(income.id);
      toast.success("Income deleted", income.client);
    } catch {
      toast.error("Couldn't delete income", "Please try again.");
    }
  };

  const handleAllocateConfirm = async (
    incomeId: string,
    allocations: FreelanceAllocation[],
  ) => {
    await allocateIncome(incomeId, allocations);
  };

  const resolveAccount = (id: string) => accounts.find((a) => a.id === id);

  const hasFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "all" ||
    categoryFilter !== null;

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-8 @container">
        {/* Header */}
        <PageHeader
          title="Income"
          description="Track freelance projects, bonuses, and side income allocations."
          actions={
            <>
              <button
            type="button"
            onClick={openAdd}
            className={headerActionClass()}
          >
            <Plus className="h-4 w-4" />
            Add income
          </button>
            </>
          }
        />

        {/* Summary Card */}
        <section
          aria-label="Income summary"
          className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
        >
          {/* Left: Yearly & Lifetime Totals */}
          <div className="flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Earned in {currentYear}
              </span>
              <span className="text-3xl font-bold tracking-tight text-emerald-600 tabular-nums md:text-4xl dark:text-emerald-400">
                {formatCurrency(stats.yearlyIncomeTotal)}
              </span>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {stats.yearlyCount} {stats.yearlyCount === 1 ? "entry" : "entries"} ·{" "}
                <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">
                  {formatCurrency(stats.monthlyAvg)}
                </strong>
                /mo avg · Lifetime {formatCurrency(stats.totalIncome)}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>Year progress ({currentMonth}/12 months)</span>
                <span className="font-semibold text-gray-700 tabular-nums dark:text-gray-300">
                  {Math.round((currentMonth / 12) * 100)}%
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${(currentMonth / 12) * 100}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-md bg-gray-50 px-4 py-3 dark:bg-gray-800/60">
              <div>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Pending split
                </span>
                <p className="mt-0.5 text-sm font-bold text-amber-600 tabular-nums dark:text-amber-400">
                  {stats.pendingCount}{" "}
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    ({formatCurrency(stats.pendingAmount)})
                  </span>
                </p>
              </div>
              <div>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Allocated
                </span>
                <p className="mt-0.5 text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {stats.allocatedCount} of {stats.totalProjects}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Source Mix & Split Strategy */}
          <div className="flex flex-col justify-between gap-4 border-t border-gray-100 pt-5 @3xl:border-l @3xl:border-t-0 @3xl:pl-8 @3xl:pt-0 dark:border-gray-800">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  By category
                </span>
                {categoryFilter && (
                  <button
                    type="button"
                    onClick={() => setCategoryFilter(null)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
                  >
                    <X className="h-3 w-3" />
                    Clear
                  </button>
                )}
              </div>

              {stats.byCategory.length === 0 ? (
                <p className="py-4 text-sm text-gray-400">
                  Log side income to see category breakdown.
                </p>
              ) : (
                <>
                  <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    {stats.byCategory.map((item) => (
                      <div
                        key={item.category}
                        style={{
                          backgroundColor: item.color,
                          width: `${item.percentage}%`,
                        }}
                        title={`${item.category}: ${formatCurrency(item.amount)}`}
                      />
                    ))}
                  </div>
                  <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {stats.byCategory.map((item) => {
                      const active = categoryFilter === item.category;
                      return (
                        <li key={item.category}>
                          <button
                            type="button"
                            onClick={() =>
                              setCategoryFilter(active ? null : item.category)
                            }
                            className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                              active
                                ? "bg-primary-50 ring-1 ring-inset ring-primary-200 dark:bg-primary-900/30 dark:ring-primary-800"
                                : "hover:bg-gray-50 dark:hover:bg-gray-800/60"
                            }`}
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-sm"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="min-w-0 flex-1 truncate font-medium text-gray-700 dark:text-gray-300">
                              {item.category}
                            </span>
                            <span className="shrink-0 font-semibold text-gray-900 tabular-nums dark:text-white">
                              {item.percentage.toFixed(0)}%
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>

            <div className="rounded-md bg-gray-50 px-3.5 py-2.5 text-xs text-gray-600 dark:bg-gray-800/60 dark:text-gray-300">
              <span className="font-semibold text-gray-900 dark:text-white">
                Default allocation rule:
              </span>{" "}
              60% Savings · 20% Spending · 20% Investment
            </div>
          </div>
        </section>

        {/* Filter & Search Toolbar */}
        {incomes.length > 0 && (
          <FilterBar
            search={<SearchInput value={searchQuery} onChange={setSearchQuery} placeholder="Search source or project…" aria-label="Search income streams" />}
          >
            <SegmentedControl
              aria-label="Allocation status"
              className="md:w-fit"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: `All (${incomes.length})` },
                { value: "pending", label: `Pending (${stats.pendingCount})` },
                { value: "allocated", label: `Allocated (${stats.allocatedCount})` },
              ]}
            />
          </FilterBar>
        )}

        {/* Income Log */}
        {filteredIncomes.length === 0 ? (
          <section className="rounded-lg border border-dashed border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <EmptyState
            title={hasFilters ? "No matching entries" : "No income streams yet"}
            description={hasFilters
                ? "Try clearing your filters or search query."
                : "Log freelance payments, bonuses, or THR to track and split them into your buckets."}
            illustration={hasFilters ? "search" : "income"}
            action={
              <>
                <button
              type="button"
              onClick={() => {
                if (hasFilters) {
                  setSearchQuery("");
                  setStatusFilter("all");
                  setCategoryFilter(null);
                } else {
                  openAdd();
                }
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary-500 px-4 text-sm font-semibold text-white hover:bg-primary-600"
            >
              {hasFilters ? (
                "Clear filters"
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add first income
                </>
              )}
            </button>
              </>
            }
          />
        </section>
        ) : (
          <section
            aria-label="Income log"
            className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-xs md:px-5 dark:border-gray-800 dark:bg-gray-800/40">
              <span className="font-semibold text-gray-700 dark:text-gray-300">
                Income log
                {categoryFilter ? ` · ${categoryFilter}` : ""}
              </span>
              <span className="text-gray-500">
                {filteredIncomes.length}{" "}
                {filteredIncomes.length === 1 ? "entry" : "entries"}
              </span>
            </div>

            <ul className="divide-y divide-gray-50 dark:divide-gray-800">
              {filteredIncomes.map((income) => {
                const depositAcc = resolveAccount(income.toAccount);
                const isAllocated =
                  income.status === "allocated" ||
                  income.status === "completed";
                const isSelected =
                  isDrawerOpen && liveViewingIncome?.id === income.id;

                let dateLabel = income.date;
                try {
                  dateLabel = format(parseISO(income.date), "d MMM yyyy");
                } catch {
                  // fallback to raw date string
                }

                return (
                  <li
                    key={income.id}
                    onClick={() => openView(income)}
                    className={`flex cursor-pointer flex-col gap-3 px-4 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between md:px-5 ${
                      isSelected
                        ? "bg-primary-50/50 dark:bg-primary-900/15"
                        : "hover:bg-gray-50/60 dark:hover:bg-gray-800/40"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      {depositAcc ? (
                        <BankLogo name={depositAcc.bank} size={32} />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                          <Briefcase className="h-4 w-4" />
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                            {income.client}
                          </h3>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${CATEGORY_BADGE_STYLES[income.category]}`}
                          >
                            {income.category}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
                          {dateLabel} · {income.project}
                          {depositAcc ? ` · ${depositAcc.bank}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <span className="text-base font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                        +{formatCurrency(income.amount)}
                      </span>

                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isAllocated ? (
                          <span className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Allocated
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              startAllocate(income, false);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-md bg-amber-50 px-2.5 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-100 dark:bg-amber-900/30 dark:text-amber-300 dark:hover:bg-amber-900/50"
                          >
                            <Zap className="h-3.5 w-3.5" />
                            Allocate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(income)}
                          aria-label={`Delete ${income.client}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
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
            onClick={openAdd}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
          >
            <Plus className="h-5 w-5" />
            Add income
          </button>
        </MobileActionBar>
      </div>

      <IncomeStreamDrawer
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setViewingIncome(null);
        }}
        viewingIncome={liveViewingIncome}
        accounts={accounts}
        onAdd={(income) => addIncome(income)}
        onDelete={(income) => deleteIncome(income.id)}
        onAllocate={(income) => startAllocate(income, true)}
      />

      <AllocateIncomeDrawer
        income={allocatingIncome}
        accounts={accounts}
        onClose={closeAllocate}
        onConfirm={handleAllocateConfirm}
      />
    </div>
  );
};
