import { useMemo } from "react";
import { Link } from "react-router-dom";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useBillStore } from "../../stores/useBillStore";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { billsForMonth, type BillMonth } from "../../utils/billMatch";
import { formatCurrency } from "../../utils/formatters";
import { BankLogo } from "../common/BankLogo";
import { StatusBadge, type BadgeTone } from "../common/StatusBadge";
import { CategoryIllustration } from "./CategoryIllustration";
import type { Bill } from "../../types/bill";

const billBadge = (r: BillMonth): { label: string; tone: BadgeTone } => {
  if (r.status === "missing") return { label: "Not found", tone: "danger" };
  if (r.status === "partly-paid")
    return { label: `${r.matches.length}/${r.occurrences} paid`, tone: "warning" };
  if (r.dueDate) {
    const days = differenceInCalendarDays(parseISO(r.dueDate), new Date());
    if (days === 0) return { label: "Due today", tone: "warning" };
    if (days > 0 && days <= 5) return { label: `In ${days}d`, tone: "warning" };
    return { label: `Due ${format(parseISO(r.dueDate), "d MMM")}`, tone: "neutral" };
  }
  return { label: "Upcoming", tone: "neutral" };
};

export const SummaryUpcomingBills = ({
  month,
  onSelectBill,
}: {
  month: string;
  onSelectBill?: (bill: Bill) => void;
}) => {
  const bills = useBillStore((s) => s.bills);
  const transactions = useSimpleTransactionStore((s) => s.transactions);
  const todayStr = format(new Date(), "yyyy-MM-dd");

  const dueBills = useMemo(() => {
    const all = billsForMonth(bills, transactions, month, todayStr).filter((b) => b.isDue);
    const pending = all.filter(
      (b) => b.status === "upcoming" || b.status === "partly-paid" || b.status === "missing",
    );
    const rank = { missing: 0, "partly-paid": 1, upcoming: 2 };
    return {
      totalDueCount: all.length,
      pending: pending.sort(
        (a, b) =>
          rank[a.status as keyof typeof rank] - rank[b.status as keyof typeof rank] ||
          (a.dueDate ?? "").localeCompare(b.dueDate ?? ""),
      ),
    };
  }, [bills, transactions, month, todayStr]);

  const pendingTotal = dueBills.pending.reduce(
    (sum, b) => sum + Math.max(0, b.expected - b.paidTotal),
    0,
  );

  return (
    <section
      aria-label="Upcoming and due bills"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            Upcoming &amp; due bills
          </h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {dueBills.pending.length > 0
              ? `${formatCurrency(Math.round(pendingTotal))} remaining in ${format(parseISO(`${month}-01`), "MMMM")}`
              : "Recurring bills matched against transactions"}
          </p>
        </div>
        <Link
          to="/simple/bills"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
        >
          Bills
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {bills.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
            No recurring bills configured yet.
          </p>
          <Link
            to="/simple/bills"
            className="mt-2 text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
          >
            Add recurring bills →
          </Link>
        </div>
      ) : dueBills.pending.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <CheckCircle2 className="mb-2 h-7 w-7 text-emerald-500/80" />
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {dueBills.totalDueCount === 0
              ? "No bills due this month"
              : "All due bills settled"}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">
            Everything scheduled for this month has been matched or marked paid.
          </p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
          {dueBills.pending.map((row) => {
            const badge = billBadge(row);
            const remaining = Math.max(0, row.expected - row.paidTotal);
            const content = (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  <CategoryIllustration category={row.bill.category} type="expense" size={28} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                        {row.bill.name}
                      </span>
                      <StatusBadge tone={badge.tone} size="sm">
                        {badge.label}
                      </StatusBadge>
                    </div>
                    <p className="flex items-center gap-1 truncate text-xs text-gray-500 dark:text-gray-400">
                      <span>{row.bill.category || row.bill.frequency}</span>
                      {row.bill.paidWith && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <BankLogo name={row.bill.paidWith} size={13} />
                            {row.bill.paidWith}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                  {formatCurrency(Math.round(remaining))}
                </span>
              </>
            );
            const rowClass =
              "-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40";
            return (
              <li key={row.bill.id}>
                {onSelectBill ? (
                  <button
                    type="button"
                    onClick={() => onSelectBill(row.bill)}
                    className={rowClass}
                  >
                    {content}
                  </button>
                ) : (
                  <Link to="/simple/bills" className={rowClass}>
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
