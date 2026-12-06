import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, SlidersHorizontal, X } from "lucide-react";
import { endOfMonth, format, isToday, isYesterday, parseISO } from "date-fns";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { useSimpleModeConfig } from "../../hooks/useSimpleModeConfig";
import { SimpleTransaction } from "../../types/simpleTransaction";
import { Select } from "../common/Select";
import { Popover } from "../common/Popover";
import { DatePicker } from "../common/DatePicker";
import { CategoryIllustration, categoryOptions } from "./CategoryIllustration";
import { toast } from "../common/Toast";
import { confirmDialog } from "../common/ConfirmDialog";
import { BankLogo } from "../common/BankLogo";
import { EmptyState, emptySecondaryBtn } from "../common/EmptyState";
import { SearchInput } from "../common/form";
import { FilterBar } from "../common/layout";
import { SegmentedControl } from "../common/SegmentedControl";
import { isNotCounted } from "../../utils/simpleFlows";
import { LoadMore, useLoadMore } from "../common/LoadMore";
import { RowActions } from "../common/RowActions";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { resolveAccount } from "../../utils/accountBalance";

/** Id prefix of a read-only "transfer in" row mirrored from an expense into another own account. */
const MIRROR = "transfer-in:";
const isMirror = (t: SimpleTransaction) => t.id.startsWith(MIRROR);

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
  const noun = isIncome ? "income" : "expense";
  const nounPlural = isIncome ? "income records" : "expenses";
  const { transactions, deleteTransaction, filters, setFilters, resetFilters, applyFilters } =
    useSimpleTransactionStore();
  const { config } = useSimpleModeConfig();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  const [search, setSearch] = useState(urlQuery);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (urlQuery) setSearch(urlQuery);
  }, [urlQuery]);

  const handleSearchChange = (val: string) => {
    setSearch(val);
    if (searchParams.has("q")) {
      const next = new URLSearchParams(searchParams);
      next.delete("q");
      setSearchParams(next, { replace: true });
    }
  };

  const hasStoreFilters = Object.values(filters).some((v) => v !== "" && v !== null);
  const hasAnyFilter = hasStoreFilters || search.trim() !== "";

  const accounts = useAccountsStore((s) => s.accounts);

  // Income also lists money moved in from another own account. That move is one expense record
  // (fromBank → toBank) with no income record of its own, so without this the receiving bank's
  // list is short of what its statement shows. These rows are read-only and never counted.
  const monthExpenses = useMemo(() => {
    const own = transactions.filter((t) => (t.type || "expense") === type && t.date.startsWith(month));
    if (!isIncome) return own;
    const transfersIn: SimpleTransaction[] = transactions
      .filter(
        (t) =>
          (t.type || "expense") === "expense" &&
          !t.fromCC &&
          !!t.toBank &&
          t.date.startsWith(month) &&
          !!resolveAccount(accounts, t.toBank),
      )
      .map((t) => ({
        ...t,
        id: `${MIRROR}${t.id}`,
        type: "income",
        description: `Transfer in from ${t.fromBank || "another account"}`,
      }));
    return [...own, ...transfersIn];
  }, [transactions, month, type, isIncome, accounts]);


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

  // Row filters belong to this page only: start clean and clear them when leaving, so they don't
  // carry over to Income / Expenses or silently change the overview totals elsewhere.
  useEffect(() => {
    resetFilters();
    return () => resetFilters();
  }, [resetFilters]);

  // `?bank=` (from the Accounts page) pre-selects the bank filter. It stays in the URL so the
  // effect above can't wipe it (React strict mode re-runs the reset); clearAll removes it.
  const urlBank = searchParams.get("bank");
  useEffect(() => {
    if (urlBank) setFilters(isIncome ? { toSource: urlBank } : { fromSource: urlBank });
  }, [urlBank, isIncome, setFilters]);

  // A date range only makes sense inside the month it was picked for; clear it when the month changes.
  const prevMonth = useRef(month);
  useEffect(() => {
    if (prevMonth.current === month) return;
    prevMonth.current = month;
    setFilters({ startDate: "", endDate: "" });
  }, [month, setFilters]);

  const { visible: pageItems, shown, total, hasMore, loadMore } = useLoadMore(filtered, [month, filters, search]);

  // Group loaded rows by day; day totals use every filtered tx of that day.
  const groups = useMemo(() => {
    const dayTotals = new Map<string, number>();
    // Day subtotal = what counts (rows marked "Not counted" stay listed but aren't added).
    filtered.forEach((t) => {
      if (!isNotCounted(t) && !isMirror(t)) dayTotals.set(t.date, (dayTotals.get(t.date) || 0) + t.amount);
    });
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
  // Empty range = whole month, so the tray shows the month bounds; only a narrower range counts as a filter.
  const customRange = (!!filters.startDate && filters.startDate !== minDate) || (!!filters.endDate && filters.endDate !== maxDate);


  const clearAll = () => {
    resetFilters();
    setSearch("");
    if (searchParams.has("q") || searchParams.has("month") || searchParams.has("bank")) {
      const next = new URLSearchParams(searchParams);
      next.delete("q");
      next.delete("month");
      next.delete("bank");
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <FilterBar
        search={
          <SearchInput
            value={search}
            onChange={handleSearchChange}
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
        <div className="w-full sm:w-52">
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
        <button
          ref={filterBtnRef}
          type="button"
          onClick={() => setIsFilterOpen((o) => !o)}
          aria-expanded={isFilterOpen}
          className={`flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${
            isFilterOpen ? "bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white" : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          More filters
          {customRange && <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />}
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

      {/* More filters tray */}
      <Popover
        anchorRef={filterBtnRef}
        open={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        matchWidth={false}
        keepOpenForNested
        estimatedHeight={180}
      >
        <div className="flex w-[min(26rem,calc(100vw-1rem))] flex-col gap-3 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-900 dark:text-white">More filters</span>
            <button
              type="button"
              onClick={() => setIsFilterOpen(false)}
              aria-label="Close filters"
              className="flex h-7 w-7 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-gray-500">Date range</span>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <DatePicker
                  size="sm"
                  aria-label="Start date"
                  placeholder="From"
                  clearable={customRange}
                  min={minDate}
                  max={filters.endDate || maxDate}
                  value={filters.startDate || minDate}
                  onChange={(v) => setFilters({ startDate: v })}
                />
              </div>
              <span className="text-gray-300">–</span>
              <div className="min-w-0 flex-1">
                <DatePicker
                  size="sm"
                  aria-label="End date"
                  placeholder="To"
                  clearable={customRange}
                  min={filters.startDate || minDate}
                  max={maxDate}
                  value={filters.endDate || maxDate}
                  onChange={(v) => setFilters({ endDate: v })}
                />
              </div>
            </div>
          </div>
        </div>
      </Popover>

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
                  const mirror = isMirror(tx);
                  const from = isIncome && !mirror ? "" : tx.fromCC ? tx.creditCardName || "Credit card" : tx.fromBank;
                  const isSwitching = mirror || isNotCounted(tx);
                  return (
                    <li
                      key={tx.id}
                      className="group flex items-center gap-1 border-b border-gray-50 pr-2 last:border-b-0 hover:bg-gray-50/60 md:pr-3 dark:border-gray-800/60 dark:hover:bg-white/[0.02]"
                    >
                      <button
                        type="button"
                        disabled={mirror}
                        title={mirror ? `Recorded as a transfer out of ${tx.fromBank}. Open it in Spending to edit.` : undefined}
                        onClick={() => (onViewClick ?? onEditClick)(tx)}
                        aria-label={`View ${tx.description || tx.subCategory || tx.category}`}
                        className="flex min-w-0 flex-1 cursor-pointer items-center disabled:cursor-default gap-3 px-4 py-3 text-left outline-none focus-visible:bg-primary-50/60 md:gap-4 md:px-5 dark:focus-visible:bg-primary-900/20"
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
                              {isIncome && !mirror ? <span aria-hidden="true">·</span> : <ArrowRight className="h-3 w-3" aria-label="to" />}
                              {isIncome && !mirror && <span>to</span>}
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
                          {mirror ? "Transfer in" : "Not counted"}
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
                      {mirror ? (
                        // Keeps the amount column aligned with rows that have actions.
                        <span className="w-14 shrink-0" aria-hidden="true" />
                      ) : (
                      <RowActions
                        onEdit={() => onEditClick(tx)}
                        editLabel={`Edit ${noun}`}
                        onDelete={async () => {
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
                        deleteLabel={`Delete ${noun}`}
                      />
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <LoadMore shown={shown} total={total} hasMore={hasMore} onLoadMore={loadMore} noun={nounPlural} />
        </section>
      )}
    </div>
  );
};
