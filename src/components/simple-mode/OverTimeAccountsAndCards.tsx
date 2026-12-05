import { useMemo } from "react";
import { Link } from "react-router-dom";
import { addMonths, differenceInCalendarDays, format, parseISO } from "date-fns";
import { ArrowRight, CreditCard as CardIcon, Wallet } from "lucide-react";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { useStatementStore } from "../../stores/useStatementStore";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { useCreditCardStore } from "../../stores/useCreditCardStore";
import { currentBalance } from "../../utils/accountBalance";
import { isInvestmentAccount } from "../../utils/simpleInvestment";
import { dueDateFor } from "../../utils/recurring";
import { formatCurrency } from "../../utils/formatters";
import { BankLogo } from "../common/BankLogo";
import { StatusBadge, type BadgeTone } from "../common/StatusBadge";
import type { Account } from "../../types/account";
import type { CreditCard } from "../../types/creditCard";

const cardDueInfo = (
  card: CreditCard,
  todayStr: string,
): { label: string; tone: BadgeTone } => {
  const unpaid = card.statements
    .filter((s) => !s.isPaid)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  const today = parseISO(todayStr);
  let targetDateStr: string;
  if (unpaid) {
    targetDateStr = unpaid.dueDate.slice(0, 10);
  } else {
    const thisMonth = format(today, "yyyy-MM");
    const thisDue = dueDateFor(thisMonth, card.billingCycle.dueDate);
    targetDateStr =
      thisDue >= todayStr
        ? thisDue
        : dueDateFor(format(addMonths(today, 1), "yyyy-MM"), card.billingCycle.dueDate);
  }

  const days = differenceInCalendarDays(parseISO(targetDateStr), today);
  if (days < 0) return { label: `${Math.abs(days)}d overdue`, tone: "danger" };
  if (days === 0) return { label: "Due today", tone: "warning" };
  if (days <= 5) return { label: `Due in ${days}d`, tone: "warning" };
  return { label: `Due ${format(parseISO(targetDateStr), "d MMM")}`, tone: "neutral" };
};

export const OverTimeAccountsAndCards = ({
  onSelectAccount,
}: {
  onSelectAccount?: (account: Account) => void;
}) => {
  const accounts = useAccountsStore((s) => s.accounts);
  const statements = useStatementStore((s) => s.statements);
  const transactions = useSimpleTransactionStore((s) => s.transactions);
  const cards = useCreditCardStore((s) => s.cards);

  const todayStr = format(new Date(), "yyyy-MM-dd");

  const accountRows = useMemo(
    () =>
      accounts
        .map((a) => ({
          account: a,
          balance: currentBalance(a, accounts, transactions, statements),
        }))
        .sort((a, b) => (b.balance ?? -1) - (a.balance ?? -1)),
    [accounts, transactions, statements],
  );
  const totalAssets = useMemo(
    () => accountRows.reduce((sum, r) => sum + (r.balance ?? 0), 0),
    [accountRows],
  );

  const cardRows = useMemo(
    () =>
      cards.map((c) => {
        const unpaidTotal = c.statements
          .filter((s) => !s.isPaid)
          .reduce((sum, s) => sum + s.totalSpent, 0);
        const owed = c.currentMonth.spent + unpaidTotal;
        const util = c.creditLimit > 0 ? (owed / c.creditLimit) * 100 : 0;
        const due = cardDueInfo(c, todayStr);
        return { card: c, owed, util, due };
      }),
    [cards, todayStr],
  );

  return (
    <section
      aria-label="Accounts and credit cards snapshot"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            Accounts &amp; cards today
          </h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Current balances and credit limit utilization.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/simple/accounts"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
          >
            Accounts
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/simple/credit-card"
            className="inline-flex items-center gap-1 text-xs font-semibold text-purple-600 hover:text-purple-700 dark:text-purple-400"
          >
            Cards
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {accountRows.length === 0 && cardRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <Wallet className="mb-2 h-8 w-8 text-gray-300 dark:text-gray-700" />
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
            No accounts or credit cards added yet.
          </p>
          <Link
            to="/simple/accounts"
            className="mt-2 text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
          >
            Add an account →
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {accountRows.length > 0 && (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {accountRows.map(({ account, balance }) => {
                const rowContent = (
                  <>
                    <div className="flex min-w-0 items-center gap-3">
                      <BankLogo name={account.bank} size={28} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                            {account.name}
                          </span>
                          {account.purpose === "emergency_fund" && (
                            <StatusBadge tone="info" size="sm">
                              Emergency
                            </StatusBadge>
                          )}
                          {isInvestmentAccount(account) && (
                            <StatusBadge tone="neutral" size="sm">
                              Investment
                            </StatusBadge>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {account.bank}
                          {account.targetAmount && account.targetAmount > 0 && balance !== null && (
                            <span className="text-gray-400">
                              {" "}
                              · Goal {Math.round((Math.max(0, balance) / account.targetAmount) * 100)}%
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      {balance === null ? (
                        <span className="text-xs font-normal text-gray-400">
                          No anchor
                        </span>
                      ) : (
                        <>
                          <p className="text-sm font-semibold text-gray-900 dark:text-white">
                            {formatCurrency(Math.round(balance))}
                          </p>
                          {totalAssets > 0 && (
                            <p className="text-xs text-gray-400">
                              {((balance / totalAssets) * 100).toFixed(1)}% of assets
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </>
                );
                const rowClass =
                  "-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40";
                return (
                  <li key={account.id}>
                    {onSelectAccount ? (
                      <button
                        type="button"
                        onClick={() => onSelectAccount(account)}
                        className={rowClass}
                      >
                        {rowContent}
                      </button>
                    ) : (
                      <Link to="/simple/accounts" className={rowClass}>
                        {rowContent}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {cardRows.length > 0 && (
            <div className="border-t border-gray-100 pt-4 dark:border-gray-800">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400">
                <CardIcon className="h-3.5 w-3.5 text-purple-500" />
                Credit cards
              </p>
              <ul className="space-y-3">
                {cardRows.map(({ card, owed, util, due }) => (
                  <li key={card.id}>
                    <Link
                      to="/simple/credit-card"
                      className="flex flex-col gap-2 rounded-md border border-gray-100 p-3 transition-colors hover:bg-gray-50/70 dark:border-gray-800 dark:hover:bg-gray-800/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <BankLogo name={card.bank} size={24} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                              {card.cardName}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              •••• {card.lastFourDigits}
                            </p>
                          </div>
                        </div>
                        <StatusBadge tone={due.tone} size="sm">
                          {due.label}
                        </StatusBadge>
                      </div>

                      <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                        <div
                          className={`h-full rounded-full ${
                            util > 70
                              ? "bg-rose-500"
                              : util > 30
                                ? "bg-amber-500"
                                : "bg-purple-500"
                          }`}
                          style={{ width: `${Math.min(util, 100)}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-gray-500 dark:text-gray-400">
                          Owed{" "}
                          <strong className="font-semibold text-purple-600 dark:text-purple-400">
                            {formatCurrency(Math.round(owed))}
                          </strong>{" "}
                          ({util.toFixed(1)}%)
                        </span>
                        <span className="text-gray-400">
                          Limit {formatCurrency(card.creditLimit)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
