import { useState } from "react";
import { ArrowRight, Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { RecurringTransaction } from "../../types/recurring";
import { Allocation } from "../../types/budget";
import { Account } from "../../types/account";
import { CreditCard } from "../../types/creditCard";
import { formatCurrency } from "../../utils/formatters";
import { billForMonth } from "../../utils/recurring";
import { CATEGORY_LABELS } from "../../utils/constants";
import { BankLogo } from "../common/BankLogo";
import { toast } from "../common/Toast";
import { EmptyState } from "../common/EmptyState";
import { SegmentedControl } from "../common/SegmentedControl";
import { StatusBadge } from "../common/StatusBadge";

interface UpcomingBillsListProps {
  month: string;
  isCurrentMonth: boolean;
  unpostedRecurring: RecurringTransaction[];
  pendingAllocations: Allocation[];
  accounts: Account[];
  cards: CreditCard[];
  /** Opens the post-confirm drawer (owned by the page). */
  onPost: (sub: RecurringTransaction) => void;
}

export const UpcomingBillsList = ({
  month,
  isCurrentMonth,
  unpostedRecurring,
  pendingAllocations,
  accounts,
  cards,
  onPost,
}: UpcomingBillsListProps) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"bills" | "allocations">("bills");
  const todayDay = new Date().getDate();

  const resolveBankName = (accountId: string) => {
    const acc = accounts.find((a) => a.id === accountId);
    if (acc) return { bank: acc.bank, label: acc.name };
    const card = cards.find((c) => c.id === accountId);
    if (card) return { bank: card.bank, label: card.cardName };
    return null;
  };

  const handlePostBill = (sub: RecurringTransaction) => {
    if (!resolveBankName(sub.accountId)) {
      toast.error("Paid from is required", "Open Bills and choose an account or card for this bill first.");
      return;
    }
    onPost(sub);
  };

  const getDueBadge = (dueDay: number) => {
    if (!isCurrentMonth) {
      return {
        text: `Day ${dueDay}`,
        tone: "neutral" as const,
      };
    }
    const diff = dueDay - todayDay;
    if (diff < 0) {
      return {
        text: `${Math.abs(diff)}d overdue`,
        tone: "danger" as const,
      };
    }
    if (diff === 0) {
      return {
        text: "Due today",
        tone: "warning" as const,
      };
    }
    if (diff <= 5) {
      return {
        text: `In ${diff}d`,
        tone: "warning" as const,
      };
    }
    return {
      text: `Day ${dueDay}`,
      tone: "neutral" as const,
    };
  };

  return (
    <section
      aria-label="Scheduled payments and allocations"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          mode="tabs"
          size="sm"
          className="!w-fit"
          aria-label="Pending items"
          value={tab}
          onChange={setTab}
          options={[
            { value: "bills", label: `Bills (${unpostedRecurring.length})` },
            { value: "allocations", label: `Allocations (${pendingAllocations.length})` },
          ]}
        />

        <button
          type="button"
          onClick={() => navigate(tab === "bills" ? "/bills" : "/budget")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
        >
          Manage
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {tab === "bills" ? (
        unpostedRecurring.length === 0 ? (
          <EmptyState size="sm" illustration="done" title="All bills posted" description="No pending recurring payments for this month." />
        ) : (
          <ul className="mt-4 divide-y divide-gray-50 dark:divide-gray-800">
            {unpostedRecurring.slice(0, 5).map((sub) => {
              const source = resolveBankName(sub.accountId);
              const bill = billForMonth(sub, month);
              const badge = getDueBadge(bill.dueDate ? Number(bill.dueDate.slice(8, 10)) : sub.dueDay);
              return (
                <li
                  key={sub.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {source ? (
                      <BankLogo name={source.bank} size={28} />
                    ) : (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-500 dark:bg-gray-800">
                        <Clock className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                          {sub.name}
                        </p>
                        <StatusBadge size="sm" tone={badge.tone}>{badge.text}</StatusBadge>
                      </div>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {sub.category}
                        {source ? ` · ${source.label}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                      {formatCurrency(bill.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePostBill(sub)}
                      className="rounded-md border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-600 dark:border-gray-700 dark:text-gray-200 dark:hover:border-primary-800 dark:hover:bg-primary-900/30 dark:hover:text-primary-300"
                    >
                      Post
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : pendingAllocations.length === 0 ? (
        <EmptyState size="sm" illustration="done" title="All salary allocations completed" description="No pending transfers in Budget." />
      ) : (
        <ul className="mt-4 divide-y divide-gray-50 dark:divide-gray-800">
          {pendingAllocations.slice(0, 5).map((alloc) => {
            const target = resolveBankName(alloc.toAccount);
            return (
              <li
                key={alloc.id}
                onClick={() => navigate("/budget")}
                className="flex cursor-pointer items-center justify-between gap-3 py-2.5 transition-colors hover:bg-gray-50/70 first:pt-0 last:pb-0 dark:hover:bg-gray-800/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {target ? (
                    <BankLogo name={target.bank} size={28} />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-500 dark:bg-gray-800">
                      <Clock className="h-4 w-4" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                      {alloc.name}
                    </p>
                    <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                      {CATEGORY_LABELS[alloc.category] ?? alloc.category}
                      {target ? ` → ${target.label}` : ""}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                  {formatCurrency(alloc.amount)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
