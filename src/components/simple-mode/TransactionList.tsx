import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Edit2, SlidersHorizontal, Trash2, X } from "lucide-react";
import { endOfMonth, format, isToday, isYesterday, parseISO } from "date-fns";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { useSimpleModeConfig } from "../../hooks/useSimpleModeConfig";
import { SimpleTransaction } from "../../types/simpleTransaction";
import { Select } from "../common/Select";
import { DatePicker } from "../common/DatePicker";
import { CategoryIllustration, categoryOptions } from "./CategoryIllustration";
import { toast } from "../common/Toast";
import { confirmDialog } from "../common/ConfirmDialog";
import { BankLogo } from "../common/BankLogo";
import { EmptyState, emptySecondaryBtn } from "../common/EmptyState";
import { SearchInput } from "../common/form";
import { FilterBar } from "../common/layout";
import { SegmentedControl } from "../common/SegmentedControl";

const PAGE_SIZE = 20;
const rp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

const dayLabel = (iso: string) => {
  const d = parseISO(iso);
  const base = format(d, "EEE, d MMM yyyy");
  if (isToday(d)) return `Today · ${base}`;
  if (isYesterday(d)) return `Yesterday · ${base}`;
  return base;
};

interface TransactionListProps {
  type?: "expense" | "income";
  month: string; // YYYY-MM
  onEditClick: (tx: SimpleTransaction) => void;
  /** Row click: open the read-only detail view. */
  onViewClick?: (tx: SimpleTransaction) => void;
}

export const TransactionList = ({ type = "expense", month, onEditClick, onViewClick }: TransactionListProps) => {
  const isIncome = type === "income";
  const switchingSub = isIncome ? "Switching In" : "Switching Out";
  const noun = isIncome ? "income" : "expense";
  const nounPlural = isIncome ? "income records" : "expenses";
  const { transactions, deleteTransaction, filters, setFilters, resetFilters, applyFilters } =
    useSimpleTransactionStore();
  const { config } = useSimpleModeConfig();
  const [search, setSearch] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [page, setPage] = useState(1);

  const hasStoreFilters = Object.values(filters).some((v) => v !== "" && v !== null);
  const hasAnyFilter = hasStoreFilters || search.trim() !== "";

  const monthExpenses = useMemo(
    () => transactions.filter((t) => (t.type || "expense") === type && t.date.startsWith(month)),
    [transactions, month, type],
  );


  // Quick chips: the month's most used categories.

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthExpenses
      .filter(applyFilters)
      .filter(
        (t) =>
          !q ||
          [t.description, t.category, t.subCategory, t.fromBank, t.toBank, t.creditCardName]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q)),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""));
    // `filters` is listed on purpose: applyFilters reads it from the store, so changes must recompute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthExpenses, applyFilters, filters, search]);

  useEffect(() => setPage(1), [month, filters, search]);

  // Row filters belong to this page only: start clean and clear them when leaving, so they don't
  // carry over to Income / Expenses or silently change the overview totals elsewhere.
  useEffect(() => {
    resetFilters();
    return () => resetFilters();
  }, [resetFilters]);

  // A date range only makes sense inside the month it was picked for; clear it when the month changes.
  const prevMonth = useRef(month);
  useEffect(() => {
    if (prevMonth.current === month) return;
    prevMonth.current = month;
    setFilters({ startDate: "", endDate: "" });
  }, [month, setFilters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  // Clamp: deleting the last row on the last page must not leave an empty page.
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Group current page by day; day totals use every filtered tx of that day.
  const groups = useMemo(() => {
    const dayTotals = new Map<string, number>();
    filtered.forEach((t) => dayTotals.set(t.date, (dayTotals.get(t.date) || 0) + t.amount));
    const out: { date: string; total: number; rows: SimpleTransaction[] }[] = [];
    pageItems.forEach((t) => {
      const last = out[out.length - 1];
      if (last && last.date === t.date) last.rows.push(t);
      else out.push({ date: t.date, total: dayTotals.get(t.date) || 0, rows: [t] });
    });
    return out;
  }, [filtered, pageItems]);

  const minDate = `${month}-01`;
  const maxDate = format(endOfMonth(parseISO(minDate)), "yyyy-MM-dd");


  const clearAll = () => {
    resetFilters();
    setSearch("");
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <FilterBar
        search={
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={isIncome ? "Search description, source or bank" : "Search description, category or bank"}
            aria-label={`Search ${nounPlural}`}
          />
        }
      >
        {!isIncome && (
          <SegmentedControl
            aria-label="Payment method"
            className="md:w-fit"
            value={filters.fromCC === null ? "all" : filters.fromCC ? "cc" : "bank"}
            onChange={(v) => setFilters({ fromCC: v === "all" ? null : v === "cc" })}
            options={[
              { value: "all", label: "All" },
              { value: "bank", label: "Bank / cash" },
              { value: "cc", label: "Credit card" },
            ]}
          />
        )}
        <div className="w-full sm:w-52">
          <Select
            aria-label="Category"
            size="sm"
            value={filters.category}
            onChange={(v) => setFilters({ category: v })}
            emptyOption="All categories"
            options={config ? categoryOptions(Object.keys(isIncome ? config.incomeCategories : config.categories), type, 20) : []}
          />
        </div>
        <button
          type="button"
          onClick={() => setIsFilterOpen((o) => !o)}
          aria-expanded={isFilterOpen}
          className={`flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${
            isFilterOpen ? "bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white" : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          More filters
          {hasStoreFilters && <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />}
        </button>
        {hasAnyFilter && (
          <button
            type="button"
            onClick={clearAll}
            className="flex h-10 items-center gap-1 rounded-lg px-2 text-sm font-medium text-gray-500 hover:text-rose-600"
          >
            <X className="h-4 w-4" />
            Clear
          </button>
        )}
      </FilterBar>

      {/* Advanced filters */}
      {isFilterOpen && (
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-gray-100 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-xs font-medium text-gray-500">Date range</span>
            <div className="flex items-center gap-2">
              <DatePicker
                size="sm"
                aria-label="Start date"
                placeholder="From"
                clearable
                min={minDate}
                max={filters.endDate || maxDate}
                value={filters.startDate}
                onChange={(v) => setFilters({ startDate: v })}
              />
              <span className="text-gray-300">–</span>
              <DatePicker
                size="sm"
                aria-label="End date"
                placeholder="To"
                clearable
                min={filters.startDate || minDate}
                max={maxDate}
                value={filters.endDate}
                onChange={(v) => setFilters({ endDate: v })}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-gray-500">{isIncome ? "Deposited to" : "Paid from (bank / card)"}</span>
            {isIncome ? (
              <Select
                size="sm"
                aria-label="Deposited to"
                value={filters.toSource}
                onChange={(v) => setFilters({ toSource: v })}
                emptyOption="All banks"
                options={(config?.banks ?? []).map((b) => ({ value: b, label: b, icon: <BankLogo name={b} size={18} /> }))}
              />
            ) : (
              <Select
                size="sm"
                aria-label="Paid from"
                value={filters.fromSource}
                onChange={(v) => setFilters({ fromSource: v })}
                emptyOption="All sources"
                options={[
                  ...(config?.banks ?? []).map((b) => ({ value: b, label: b, icon: <BankLogo name={b} size={18} /> })),
                  ...(config?.creditCards ?? []).map((c) => ({ value: c, label: `${c} (credit card)`, icon: <BankLogo name={c} size={18} /> })),
                ]}
              />
            )}
          </div>
          
          
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
          <EmptyState
            illustration={hasAnyFilter ? "search" : isIncome ? "income" : "transactions"}
            title={hasAnyFilter ? "No matches found" : `No ${nounPlural} this month`}
            description={
              hasAnyFilter
                ? "Try changing the search or filters."
                : `Tap “${isIncome ? "Add income" : "Add expense"}” to record your first one.`
            }
            action={
              hasAnyFilter ? (
                <button type="button" onClick={clearAll} className={emptySecondaryBtn}>
                  Clear all filters
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <section
          aria-label={isIncome ? "Income" : "Expenses"}
          className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
        >
          {groups.map((g) => (
            <div key={g.date}>
              <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-xs md:px-5 md:text-sm dark:border-gray-800 dark:bg-gray-800/40">
                <span className="font-semibold text-gray-700 dark:text-gray-300">{dayLabel(g.date)}</span>
                <span className={isIncome ? "text-emerald-600 dark:text-emerald-400" : "text-gray-500"}>
                  {isIncome ? "+ " : ""}
                  {rp(g.total)}
                </span>
              </div>
              <ul>
                {g.rows.map((tx) => {
                  // Income is stored with fromBank "Outside"; only the receiving bank matters.
                  const from = isIncome ? "" : tx.fromCC ? tx.creditCardName || "Credit card" : tx.fromBank;
                  const isSwitching = tx.subCategory === switchingSub;
                  return (
                    <li
                      key={tx.id}
                      className="group flex items-center gap-1 border-b border-gray-50 pr-2 last:border-b-0 hover:bg-gray-50/60 md:pr-3 dark:border-gray-800/60 dark:hover:bg-white/[0.02]"
                    >
                      <button
                        type="button"
                        onClick={() => (onViewClick ?? onEditClick)(tx)}
                        aria-label={`View ${tx.description || tx.subCategory || tx.category}`}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3 text-left outline-none focus-visible:bg-primary-50/60 md:gap-4 md:px-5 dark:focus-visible:bg-primary-900/20"
                      >
                      <CategoryIllustration category={tx.category} type={type} size={38} />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                          {tx.description || tx.subCategory || tx.category}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-gray-500 md:text-[13px] dark:text-gray-400">
                          <span>
                            {tx.category}
                            {tx.subCategory ? ` · ${tx.subCategory}` : ""}
                          </span>
                          {from && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <BankLogo name={from} size={14} />
                                <span className={tx.fromCC ? "text-purple-600 dark:text-purple-400" : ""}>{from}</span>
                              </span>
                            </>
                          )}
                          {tx.toBank && (
                            <>
                              {isIncome ? <span aria-hidden="true">·</span> : <ArrowRight className="h-3 w-3" aria-label="to" />}
                              {isIncome && <span>to</span>}
                              <span className="inline-flex items-center gap-1">
                                <BankLogo name={tx.toBank} size={14} />
                                <span className="text-emerald-600 dark:text-emerald-400">{tx.toBank}</span>
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                      {tx.fromCC && (
                        <span className="hidden rounded bg-purple-50 px-2 py-0.5 text-xs font-semibold text-purple-600 sm:inline dark:bg-purple-900/30 dark:text-purple-300">
                          Credit card
                        </span>
                      )}
                      {isSwitching && (
                        <span className="hidden rounded bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-500 sm:inline dark:bg-gray-800 dark:text-gray-400">
                          Not counted
                        </span>
                      )}
                      <span
                        className={`text-right text-sm font-semibold md:min-w-[110px] ${
                          isSwitching
                            ? "text-gray-400"
                            : isIncome
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-gray-900 dark:text-white"
                        }`}
                      >
                        {isIncome ? "+ " : ""}
                        {rp(tx.amount)}
                      </span>
                      </button>
                      <div className="flex items-center md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={() => onEditClick(tx)}
                          aria-label={`Edit ${noun}`}
                          className="p-1.5 text-gray-400 hover:text-primary-500"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirmDialog({
                              title: `Delete this ${noun}?`,
                              description: "This action can't be undone.",
                            });
                            if (!ok) return;
                            try {
                              await deleteTransaction(tx.id);
                              toast.success(`${isIncome ? "Income" : "Expense"} deleted`);
                            } catch {
                              toast.error(`Couldn't delete ${noun}`, "Please try again.");
                            }
                          }}
                          aria-label={`Delete ${noun}`}
                          className="p-1.5 text-gray-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 md:px-5 dark:border-gray-800">
              <span className="text-xs text-gray-500">
                Page {currentPage} of {totalPages} · {filtered.length} {nounPlural}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={currentPage === 1}
                  onClick={() => setPage(Math.max(1, currentPage - 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-30 dark:border-gray-800 dark:text-gray-300"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-30 dark:border-gray-800 dark:text-gray-300"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
