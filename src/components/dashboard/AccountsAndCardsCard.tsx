import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Account, AccountPurpose } from "../../types/account";
import { BankLogo } from "../common/BankLogo";
import { formatCurrency } from "../../utils/formatters";
import { EmptyState } from "../common/EmptyState";
import { SegmentedControl } from "../common/SegmentedControl";
import { StatusBadge } from "../common/StatusBadge";

interface CreditCardSummary {
  id: string;
  name: string;
  bank: string;
  lastFourDigits: string;
  spent: number;
  available: number;
  limit: number;
  dueDateDay: number;
  utilization: number;
  daysToDue: number;
}

interface AccountsAndCardsCardProps {
  accounts: Account[];
  totalBalance: number;
  creditCards: CreditCardSummary[];
}

const PURPOSE_LABELS: Record<AccountPurpose, string> = {
  salary_savings: "Salary & savings",
  daily_spending: "Daily spending",
  family_allocation: "Family",
  freelance: "Freelance",
  emergency_fund: "Emergency fund",
  investment: "Investment",
};

export const AccountsAndCardsCard = ({
  accounts,
  totalBalance,
  creditCards,
}: AccountsAndCardsCardProps) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"buckets" | "cards">("buckets");

  const sortedAccounts = [...accounts].sort((a, b) => b.balance - a.balance);
  const topAccounts = sortedAccounts.slice(0, 6);

  return (
    <section
      aria-label="Accounts and credit cards"
      className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          mode="tabs"
          size="sm"
          className="!w-fit"
          aria-label="Accounts and cards"
          value={tab}
          onChange={setTab}
          options={[
            { value: "buckets", label: `Liquid buckets (${accounts.length})` },
            { value: "cards", label: `Credit cards (${creditCards.length})` },
          ]}
        />

        <button
          type="button"
          onClick={() =>
            navigate(tab === "buckets" ? "/accounts" : "/credit-card")
          }
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
        >
          {tab === "buckets" ? "Manage buckets" : "Manage cards"}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {tab === "buckets" ? (
        topAccounts.length === 0 ? (
          <EmptyState
            size="sm"
            illustration="wallet"
            title="No active asset buckets yet"
            action={
              <button type="button" onClick={() => navigate("/accounts")} className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400">
                Add your first account →
              </button>
            }
          />
        ) : (
          <ul className="mt-4 divide-y divide-gray-50 dark:divide-gray-800">
            {topAccounts.map((acc) => {
              const sharePct =
                totalBalance > 0 ? (acc.balance / totalBalance) * 100 : 0;
              return (
                <li
                  key={acc.id}
                  onClick={() => navigate("/accounts")}
                  className="flex cursor-pointer items-center gap-3 py-2.5 transition-colors hover:bg-gray-50/70 first:pt-0 last:pb-0 dark:hover:bg-gray-800/40"
                >
                  <BankLogo name={acc.bank} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                        {acc.name}
                      </p>
                      {acc.isSalaryAccount && (
                        <span className="rounded bg-primary-50 px-1.5 py-0.5 text-[10px] font-semibold text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
                          Salary
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {acc.bank} · {PURPOSE_LABELS[acc.purpose] ?? acc.purpose}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                      {formatCurrency(acc.balance)}
                    </p>
                    <p className="text-xs text-gray-400">
                      {sharePct.toFixed(0)}% of assets
                    </p>
                  </div>
                </li>
              );
            })}
            {sortedAccounts.length > 6 && (
              <li className="pt-3 text-center">
                <button
                  type="button"
                  onClick={() => navigate("/accounts")}
                  className="text-xs font-semibold text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                >
                  +{sortedAccounts.length - 6} more accounts
                </button>
              </li>
            )}
          </ul>
        )
      ) : creditCards.length === 0 ? (
        <EmptyState
          size="sm"
          illustration="card"
          title="No credit cards configured"
          action={
            <button type="button" onClick={() => navigate("/credit-card")} className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400">
              Add a credit card →
            </button>
          }
        />
      ) : (
        <ul className="mt-4 space-y-3">
          {creditCards.map((card) => {
            const isHigh = card.utilization > 30;
            const isDueSoon = card.daysToDue <= 7 && card.spent > 0;
            return (
              <li
                key={card.id}
                onClick={() => navigate("/credit-card")}
                className="flex cursor-pointer flex-col gap-2.5 rounded-md border border-gray-100 p-3.5 transition-colors hover:bg-gray-50/70 dark:border-gray-800 dark:hover:bg-gray-800/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <BankLogo name={card.bank} size={28} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                        {card.name}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        •••• {card.lastFourDigits} · Due day {card.dueDateDay}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone={isDueSoon ? "danger" : "neutral"}>{card.daysToDue === 0 ? "Due today" : `Due in ${card.daysToDue}d`}</StatusBadge>
                </div>

                <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                  <div
                    className={`h-full rounded-full ${
                      isHigh ? "bg-amber-500" : "bg-purple-500"
                    }`}
                    style={{ width: `${Math.min(card.utilization, 100)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-gray-500 dark:text-gray-400">
                    Used{" "}
                    <strong className="font-semibold text-purple-600 dark:text-purple-400">
                      {formatCurrency(card.spent)}
                    </strong>{" "}
                    ({card.utilization.toFixed(1)}%)
                  </span>
                  <span className="text-gray-500 dark:text-gray-400">
                    Avail {formatCurrency(card.available)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

