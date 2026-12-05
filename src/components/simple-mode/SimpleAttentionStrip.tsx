import { useMemo } from "react";
import { AlertTriangle, ArrowRight, Bell, CreditCard, Wallet } from "lucide-react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { useStatementStore } from "../../stores/useStatementStore";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { useSimpleBudgetStore } from "../../stores/useSimpleBudgetStore";
import { useBillStore } from "../../stores/useBillStore";
import { useCreditCardStore } from "../../stores/useCreditCardStore";
import { accountMonth } from "../../utils/accountBalance";
import { billsForMonth } from "../../utils/billMatch";
import { budgetTransactions } from "../../utils/simpleBudget";
import { formatCurrency } from "../../utils/formatters";

export const SimpleAttentionStrip = ({ month }: { month: string }) => {
  const navigate = useNavigate();
  const accounts = useAccountsStore((s) => s.accounts);
  const statements = useStatementStore((s) => s.statements);
  const transactions = useSimpleTransactionStore((s) => s.transactions);
  const budgets = useSimpleBudgetStore((s) => s.budgets);
  const bills = useBillStore((s) => s.bills);
  const cards = useCreditCardStore((s) => s.cards);

  const items = useMemo(() => {
    const today = new Date();
    const todayStr = format(today, "yyyy-MM-dd");
    const list: {
      id: string;
      icon: typeof AlertTriangle;
      tone: "rose" | "amber" | "purple" | "blue";
      title: string;
      detail: string;
      to: string;
    }[] = [];

    // 1. Over-budget categories/items
    const overBudgets = budgets
      .map((b) => ({
        b,
        spent: budgetTransactions(b, transactions, month).reduce((s, t) => s + t.amount, 0),
      }))
      .filter((x) => x.b.amount > 0 && x.spent > x.b.amount)
      .sort((a, b) => b.spent - b.b.amount - (a.spent - a.b.amount));

    if (overBudgets.length > 0) {
      const top = overBudgets[0];
      list.push({
        id: "over-budget",
        icon: AlertTriangle,
        tone: "rose",
        title:
          overBudgets.length === 1
            ? `${top.b.name} over budget`
            : `${overBudgets.length} budgets over limit`,
        detail:
          overBudgets.length === 1
            ? `Over by ${formatCurrency(top.spent - top.b.amount)}`
            : `${top.b.name} over by ${formatCurrency(top.spent - top.b.amount)}`,
        to: "/simple/budget",
      });
    }

    // 2. Credit card statement overdue or due within 7 days
    const unpaidCards = cards
      .flatMap((c) =>
        c.statements
          .filter((s) => !s.isPaid)
          .map((s) => ({
            card: c,
            statement: s,
            days: differenceInCalendarDays(parseISO(s.dueDate.slice(0, 10)), today),
          })),
      )
      .filter((x) => x.days <= 7)
      .sort((a, b) => a.days - b.days);

    if (unpaidCards.length > 0) {
      const urgent = unpaidCards[0];
      list.push({
        id: "cc-due",
        icon: CreditCard,
        tone: "purple",
        title:
          urgent.days < 0
            ? `${urgent.card.cardName} ${Math.abs(urgent.days)}d overdue`
            : urgent.days === 0
              ? `${urgent.card.cardName} due today`
              : `${urgent.card.cardName} due in ${urgent.days}d`,
        detail: `${formatCurrency(urgent.statement.totalSpent)} statement unpaid`,
        to: "/simple/credit-card",
      });
    }

    // 3. Missing / partly-paid / upcoming bills this month
    const dueBills = billsForMonth(bills, transactions, month, todayStr).filter((b) => b.isDue);
    const missingBills = dueBills.filter(
      (b) => b.status === "missing" || b.status === "partly-paid",
    );
    const upcomingBills = dueBills.filter((b) => b.status === "upcoming");

    if (missingBills.length > 0) {
      const total = missingBills.reduce(
        (s, b) => s + Math.max(0, b.expected - b.paidTotal),
        0,
      );
      list.push({
        id: "bills-missing",
        icon: Bell,
        tone: "amber",
        title: `${missingBills.length} ${missingBills.length === 1 ? "bill" : "bills"} not found yet`,
        detail: `${formatCurrency(Math.round(total))} expected`,
        to: "/simple/bills",
      });
    } else if (upcomingBills.length > 0) {
      const total = upcomingBills.reduce((s, b) => s + b.expected, 0);
      list.push({
        id: "bills-upcoming",
        icon: Bell,
        tone: "amber",
        title: `${upcomingBills.length} upcoming ${upcomingBills.length === 1 ? "bill" : "bills"}`,
        detail: `${formatCurrency(Math.round(total))} due this month`,
        to: "/simple/bills",
      });
    }

    // 4. Accounts off / missing anchor
    const offOrUnanchored = accounts.filter((a) => {
      const status = accountMonth(a, month, accounts, transactions, statements).status;
      return status === "off" || status === "no-anchor";
    });
    if (offOrUnanchored.length > 0 && list.length < 4) {
      const offCount = accounts.filter(
        (a) => accountMonth(a, month, accounts, transactions, statements).status === "off",
      ).length;
      list.push({
        id: "accounts-check",
        icon: Wallet,
        tone: "blue",
        title:
          offCount > 0
            ? `${offCount} ${offCount === 1 ? "account" : "accounts"} off reconciliation`
            : `${offOrUnanchored.length} ${offOrUnanchored.length === 1 ? "account needs" : "accounts need"} starting point`,
        detail: "Review balances in Accounts",
        to: "/simple/accounts",
      });
    }

    return list.slice(0, 4);
  }, [accounts, statements, transactions, budgets, bills, cards, month]);

  if (items.length === 0) return null;

  const toneStyles = {
    rose: "border-rose-200/80 bg-rose-50/70 text-rose-700 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/50",
    amber:
      "border-amber-200/80 bg-amber-50/70 text-amber-800 hover:bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50",
    purple:
      "border-purple-200/80 bg-purple-50/70 text-purple-700 hover:bg-purple-50 dark:border-purple-900/50 dark:bg-purple-950/30 dark:text-purple-300 dark:hover:bg-purple-950/50",
    blue: "border-primary-200/80 bg-primary-50/70 text-primary-700 hover:bg-primary-50 dark:border-primary-900/50 dark:bg-primary-950/30 dark:text-primary-300 dark:hover:bg-primary-950/50",
  };

  return (
    <section
      aria-label="Needs attention"
      className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate(item.to)}
            className={`group flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${toneStyles[item.tone]}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{item.title}</p>
              <p className="truncate text-[11px] opacity-80">{item.detail}</p>
            </div>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
          </button>
        );
      })}
    </section>
  );
};
