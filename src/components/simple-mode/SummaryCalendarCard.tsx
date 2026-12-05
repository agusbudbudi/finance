import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isSameDay,
  parseISO,
  startOfMonth,
} from "date-fns";
import { ArrowRight } from "lucide-react";
import type { SimpleTransaction } from "../../types/simpleTransaction";
import { isNotCounted } from "../../utils/simpleFlows";
import { formatCurrency } from "../../utils/formatters";
import { CategoryIllustration } from "./CategoryIllustration";
import { Drawer } from "../common/Drawer";
import { BankLogo } from "../common/BankLogo";
import { StatusBadge } from "../common/StatusBadge";

export interface SimpleDayData {
  date: Date;
  transactions: SimpleTransaction[];
  pureIncome: number;
  pureExpense: number;
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export const SummaryCalendarCard = ({
  month,
  transactions,
  onOpenDay,
}: {
  month: string;
  transactions: SimpleTransaction[];
  onOpenDay: (data: SimpleDayData) => void;
}) => {
  const monthStart = useMemo(() => startOfMonth(parseISO(`${month}-01`)), [month]);
  const daysInMonth = useMemo(
    () => eachDayOfInterval({ start: monthStart, end: endOfMonth(monthStart) }),
    [monthStart],
  );
  const mondayOffset = (getDay(monthStart) + 6) % 7;
  const paddingDays = Array.from({ length: mondayOffset });
  const today = new Date();

  const { dayMap, activeSpendDays, elapsedDays, recent } = useMemo(() => {
    const map = new Map<
      string,
      { transactions: SimpleTransaction[]; pureIncome: number; pureExpense: number }
    >();

    const monthTxs = transactions
      .filter((t) => t.date.startsWith(month))
      .sort((a, b) => b.date.localeCompare(a.date));

    for (const t of monthTxs) {
      const entry = map.get(t.date) ?? {
        transactions: [],
        pureIncome: 0,
        pureExpense: 0,
      };
      entry.transactions.push(t);
      if (!isNotCounted(t)) {
        if (t.type === "income") entry.pureIncome += t.amount;
        else entry.pureExpense += t.amount;
      }
      map.set(t.date, entry);
    }

    const todayKey = format(new Date(), "yyyy-MM-dd");
    const isCur = month === todayKey.slice(0, 7);
    const daysUpToNow = isCur ? new Date().getDate() : daysInMonth.length;
    let spendDays = 0;
    for (const d of daysInMonth) {
      if (d.getDate() > daysUpToNow) break;
      const e = map.get(format(d, "yyyy-MM-dd"));
      if (e && e.pureExpense > 0) spendDays++;
    }

    return {
      dayMap: map,
      activeSpendDays: spendDays,
      elapsedDays: daysUpToNow,
      recent: monthTxs.slice(0, 5),
    };
  }, [transactions, month, daysInMonth]);

  const noSpendDays = Math.max(0, elapsedDays - activeSpendDays);

  const getDayData = (date: Date): SimpleDayData => {
    const entry = dayMap.get(format(date, "yyyy-MM-dd"));
    return {
      date,
      transactions: entry?.transactions ?? [],
      pureIncome: entry?.pureIncome ?? 0,
      pureExpense: entry?.pureExpense ?? 0,
    };
  };

  return (
    <section
      aria-label="Daily activity calendar and recent transactions"
      className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 lg:grid-cols-12 lg:gap-8 dark:border-gray-800 dark:bg-gray-900"
    >
      {/* Left: Month Calendar Grid */}
      <div className="flex flex-col lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Activity calendar
            </h3>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {format(monthStart, "MMMM yyyy")} · click any day for details
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
            <span>{activeSpendDays} spend</span>
            <span>·</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {noSpendDays} no-spend
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1 text-[11px] font-medium text-gray-400">
              {w}
            </div>
          ))}
          {paddingDays.map((_, i) => (
            <div key={`pad-${i}`} className="h-9" />
          ))}
          {daysInMonth.map((date) => {
            const data = getDayData(date);
            const isToday = isSameDay(date, today);
            const hasIncome = data.pureIncome > 0;
            const hasExpense = data.pureExpense > 0;
            const hasAny = data.transactions.length > 0;

            return (
              <button
                key={date.toISOString()}
                type="button"
                onClick={() => onOpenDay(data)}
                aria-label={format(date, "EEEE, d MMMM yyyy")}
                className={`relative flex h-9 flex-col items-center justify-center rounded-md text-xs transition-colors ${
                  isToday
                    ? "bg-primary-500 font-semibold text-white"
                    : hasAny
                      ? "font-medium text-gray-900 hover:bg-gray-100 dark:text-white dark:hover:bg-gray-800"
                      : "text-gray-400 hover:bg-gray-50 dark:text-gray-500 dark:hover:bg-gray-800/60"
                }`}
              >
                <span className="tabular-nums">{format(date, "d")}</span>
                {(hasIncome || hasExpense) && (
                  <span className="mt-0.5 flex items-center gap-0.5">
                    {hasIncome && (
                      <span
                        className={`h-1 w-1 rounded-full ${
                          isToday ? "bg-white" : "bg-emerald-500"
                        }`}
                      />
                    )}
                    {hasExpense && (
                      <span
                        className={`h-1 w-1 rounded-full ${
                          isToday ? "bg-white/80" : "bg-rose-500"
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-end gap-4 text-[11px] text-gray-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Income
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            Spending
          </span>
        </div>
      </div>

      {/* Right: Recent Activity */}
      <div className="flex flex-col border-t border-gray-100 pt-5 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0 dark:border-gray-800">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Recent transactions
            </h3>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              Latest entries in {format(monthStart, "MMMM")}
            </p>
          </div>
          <Link
            to="/simple/spending"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
          >
            All spending
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">
            No transactions recorded in {format(monthStart, "MMMM")}.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
            {recent.map((tx) => {
              const isIncome = tx.type === "income";
              const notCounted = isNotCounted(tx);
              const title = tx.description || tx.subCategory || tx.category;
              const bank = isIncome
                ? tx.toBank
                : tx.fromCC
                  ? tx.creditCardName || "Credit card"
                  : tx.fromBank;

              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => onOpenDay(getDayData(parseISO(tx.date)))}
                    className="-mx-2.5 flex w-[calc(100%+1.25rem)] items-center justify-between gap-4 rounded-lg px-2.5 py-3.5 text-left transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-800/40"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <CategoryIllustration
                        category={tx.category}
                        type={isIncome ? "income" : "expense"}
                        size={38}
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                            {title}
                          </span>
                          {notCounted && (
                            <StatusBadge tone="neutral" size="sm">
                              Not counted
                            </StatusBadge>
                          )}
                        </div>
                        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-gray-500 dark:text-gray-400">
                          <span>{format(parseISO(tx.date), "d MMM")}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{tx.subCategory || tx.category}</span>
                          {bank && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <BankLogo name={bank} size={13} />
                                <span>{bank}</span>
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 text-sm font-semibold tabular-nums ${
                        notCounted
                          ? "text-gray-400"
                          : isIncome
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-gray-900 dark:text-white"
                      }`}
                    >
                      {isIncome ? "+" : "−"}
                      {formatCurrency(tx.amount)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};

export const SummaryDayDrawer = ({
  data,
  onClose,
}: {
  data: SimpleDayData | null;
  onClose: () => void;
}) => (
  <Drawer
    isOpen={data !== null}
    onClose={onClose}
    title={data ? format(data.date, "EEEE, d MMMM yyyy") : ""}
    closeOnEscape
  >
    {data && (
      <div className="space-y-5">
        {(data.pureIncome > 0 || data.pureExpense > 0) && (
          <div className="grid grid-cols-2 divide-x divide-gray-100 rounded-lg border border-gray-100 bg-gray-50/70 py-3 dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-800/40">
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">Pure income</p>
              <p className="mt-0.5 text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                {formatCurrency(data.pureIncome)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">Pure spending</p>
              <p className="mt-0.5 text-sm font-bold text-rose-600 tabular-nums dark:text-rose-400">
                {formatCurrency(data.pureExpense)}
              </p>
            </div>
          </div>
        )}

        {data.transactions.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-400">
            No transactions on this day.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
            {data.transactions.map((tx) => {
              const isIncome = tx.type === "income";
              const notCounted = isNotCounted(tx);
              const bank = isIncome
                ? tx.toBank
                : tx.fromCC
                  ? tx.creditCardName || "Credit card"
                  : tx.fromBank;

              return (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CategoryIllustration
                      category={tx.category}
                      type={isIncome ? "income" : "expense"}
                      size={32}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                        {tx.description || tx.subCategory || tx.category}
                      </p>
                      <p className="flex items-center gap-1.5 truncate text-xs text-gray-500 dark:text-gray-400">
                        {bank && <BankLogo name={bank} size={13} />}
                        <span className="truncate">
                          {tx.subCategory || tx.category}
                          {notCounted ? " · Not counted" : ""}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold tabular-nums ${
                      notCounted
                        ? "text-gray-400"
                        : isIncome
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-gray-900 dark:text-white"
                    }`}
                  >
                    {isIncome ? "+" : "−"}
                    {formatCurrency(tx.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    )}
  </Drawer>
);
