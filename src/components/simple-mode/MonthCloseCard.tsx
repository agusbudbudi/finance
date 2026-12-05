import { ReactNode, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { CheckCircle2, ChevronDown, ChevronRight, CircleAlert, CircleDashed } from "lucide-react";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { useStatementStore } from "../../stores/useStatementStore";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { useBillStore } from "../../stores/useBillStore";
import { useCreditCardStore } from "../../stores/useCreditCardStore";
import { useSimpleBudgetStore } from "../../stores/useSimpleBudgetStore";
import { accountMonth } from "../../utils/accountBalance";
import { billsForMonth } from "../../utils/billMatch";
import { budgetTransactions } from "../../utils/simpleBudget";
import { formatCurrency } from "../../utils/formatters";
import { plural } from "../../utils/plural";
import { BankLogo } from "../common/BankLogo";

type State = "done" | "attention" | "todo";

const ICON: Record<State, ReactNode> = {
  done: <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-label="Done" />,
  attention: <CircleAlert className="h-5 w-5 text-rose-500" aria-label="Needs attention" />,
  todo: <CircleDashed className="h-5 w-5 text-gray-300 dark:text-gray-600" aria-label="Not set up" />,
};

const Chip = ({ children, tone }: { children: ReactNode; tone: "ok" | "bad" | "muted" }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ${
      tone === "ok"
        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
        : tone === "bad"
          ? "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"
          : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
    }`}
  >
    {children}
  </span>
);

const Row = ({ state, title, detail, chips, to }: { state: State; title: string; detail: string; chips?: ReactNode; to: string }) => (
  <Link to={to} className="group flex items-start gap-3 px-5 py-4 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50">
    <span className="mt-0.5 shrink-0">{ICON[state]}</span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold text-gray-900 dark:text-white">{title}</span>
      <span className="block text-xs text-gray-500 dark:text-gray-400">{detail}</span>
      {chips && <span className="mt-2 flex flex-wrap gap-1.5">{chips}</span>}
    </span>
    <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-gray-300 group-hover:text-gray-500" aria-hidden="true" />
  </Link>
);

/**
 * Closing a month: everything Simple mode needs after the month's statements are imported, each
 * row linking to where it's fixed. Accounts reconciled, bills found, card bills paid, and every
 * transaction categorised.
 */
export const MonthCloseCard = ({ month }: { month: string }) => {
  const accounts = useAccountsStore((s) => s.accounts);
  const statements = useStatementStore((s) => s.statements);
  const transactions = useSimpleTransactionStore((s) => s.transactions);
  const bills = useBillStore((s) => s.bills);
  const cards = useCreditCardStore((s) => s.cards);
  const budgets = useSimpleBudgetStore((s) => s.budgets);
  const [expanded, setExpanded] = useState(false);
  const today = format(new Date(), "yyyy-MM-dd");
  const monthLabel = format(parseISO(`${month}-01`), "MMMM");

  const acc = useMemo(
    () => accounts.map((a) => ({ account: a, m: accountMonth(a, month, accounts, transactions, statements) })),
    [accounts, month, transactions, statements],
  );
  const billRows = useMemo(() => billsForMonth(bills, transactions, month, today).filter((b) => b.isDue), [bills, transactions, month, today]);
  const cardBills = useMemo(
    () =>
      cards.flatMap((c) =>
        c.statements
          // This month's statements, plus any older one still unpaid past its due date.
          .filter((s) => s.month === month || (!s.isPaid && s.dueDate < today))
          .map((s) => ({ card: c, s, overdue: !s.isPaid && s.dueDate < today })),
      ),
    [cards, month, today],
  );
  const uncategorised = useMemo(
    () => transactions.filter((t) => t.date.startsWith(month) && (!t.category || !t.subCategory)).length,
    [transactions, month],
  );
  const overBudgets = useMemo(
    () =>
      budgets
        .map((b) => ({
          b,
          spent: budgetTransactions(b, transactions, month).reduce((sum, t) => sum + t.amount, 0),
        }))
        .filter((x) => x.b.amount > 0 && x.spent > x.b.amount),
    [budgets, transactions, month],
  );

  // Accounts
  const reconciled = acc.filter((r) => r.m.status === "reconciled");
  const off = acc.filter((r) => r.m.status === "off");
  const accState: State = accounts.length === 0 ? "todo" : reconciled.length === acc.length ? "done" : "attention";
  const accDetail =
    accounts.length === 0
      ? "Add your accounts to check their balances against each statement."
      : `${reconciled.length} of ${plural(acc.length, "account")} reconciled${off.length ? ` · ${off.length} doesn't match` : ""}`;

  // Bills
  const settled = billRows.filter((b) => b.status === "paid" || b.status === "manual");
  const missing = billRows.filter((b) => b.status === "missing" || b.status === "partly-paid");
  const upcoming = billRows.filter((b) => b.status === "upcoming");
  const billState: State = bills.length === 0 ? "todo" : missing.length === 0 ? "done" : "attention";
  const billDetail =
    bills.length === 0
      ? "Add recurring bills to see which ones were paid this month."
      : billRows.length === 0
        ? "No bills due this month."
        : `${settled.length} of ${billRows.length} found${missing.length ? ` · ${missing.length} not found yet` : ""}${upcoming.length ? ` · ${upcoming.length} upcoming` : ""}`;

  // Card bills
  const unpaid = cardBills.filter((c) => !c.s.isPaid);
  const overdue = cardBills.filter((c) => c.overdue);
  // An unpaid bill that isn't due yet is fine; only a missed due date needs attention.
  const cardState: State = cards.length === 0 ? "todo" : overdue.length > 0 ? "attention" : "done";
  const cardDetail =
    cards.length === 0
      ? "No credit card set up."
      : cardBills.length === 0
        ? `No statement closed in ${monthLabel}.`
        : unpaid.length === 0
          ? "All statements paid."
          : `${plural(unpaid.length, "statement")} unpaid${overdue.length ? ` · ${overdue.length} past due` : ""}`;

  const catState: State = uncategorised === 0 ? "done" : "attention";
  const budgetState: State = budgets.length === 0 ? "todo" : overBudgets.length === 0 ? "done" : "attention";
  const budgetDetail =
    budgets.length === 0
      ? "Set spending limits to watch for overruns."
      : overBudgets.length === 0
        ? `All ${plural(budgets.length, "budget")} within limit.`
        : `${plural(overBudgets.length, "budget")} over limit`;

  const states = [accState, billState, cardState, budgetState, catState];
  const allDone = states.every((s) => s === "done");
  const open = states.filter((s) => s === "attention").length;

  return (
    <section aria-label={`${monthLabel} month close`} className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className={`flex w-full flex-wrap items-center justify-between gap-2 px-5 py-4 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40 ${
          expanded ? "border-b border-gray-100 dark:border-gray-800" : ""
        }`}
      >
        <span>
          <span className="block text-sm font-semibold text-gray-900 dark:text-white">Close {monthLabel}</span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">After importing the month's statements, check these off.</span>
        </span>
        <span className="flex items-center gap-2">
          {allDone ? (
            <Chip tone="ok">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Month closed
            </Chip>
          ) : (
            open > 0 && <Chip tone="bad">{plural(open, "item")} to check</Chip>
          )}
          <ChevronDown
            className={`h-4 w-4 text-gray-400 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </span>
      </button>

      {expanded && (
      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        <Row
          state={accState}
          title="Accounts reconciled"
          detail={accDetail}
          to="/simple/accounts"
          chips={acc.map(({ account, m }) => (
            <Chip key={account.id} tone={m.status === "reconciled" ? "ok" : m.status === "off" ? "bad" : "muted"}>
              <BankLogo name={account.bank} size={14} />
              {account.name}
              {m.status === "reconciled"
                ? " ✓"
                : m.status === "off" && m.difference !== null
                  ? ` · off ${formatCurrency(Math.abs(Math.round(m.difference)))}`
                  : m.status === "no-statement"
                    ? " · no statement"
                    : " · no starting point"}
            </Chip>
          ))}
        />
        <Row
          state={billState}
          title="Bills found"
          detail={billDetail}
          to="/simple/bills"
          chips={
            (missing.length > 0 || upcoming.length > 0) && (
              <>
                {missing.map((b) => (
                  <Chip key={b.bill.id} tone="bad">
                    {b.bill.name}
                    {b.status === "partly-paid" ? ` · ${b.matches.length}/${b.occurrences}` : ""}
                  </Chip>
                ))}
                {upcoming.map((b) => (
                  <Chip key={b.bill.id} tone="muted">
                    {b.bill.name}
                    {b.dueDate ? ` · due ${format(parseISO(b.dueDate), "d MMM")}` : " · upcoming"}
                  </Chip>
                ))}
              </>
            )
          }
        />
        <Row
          state={cardState}
          title="Card bills paid"
          detail={cardDetail}
          to="/simple/credit-card"
          chips={cardBills.map(({ card, s, overdue: late }) => (
            <Chip key={s.id} tone={s.isPaid ? "ok" : late ? "bad" : "muted"}>
              <BankLogo name={card.bank} size={14} />
              {card.cardName} · {format(parseISO(`${s.month}-01`), "MMM")} · {formatCurrency(s.totalSpent)}
              {s.isPaid ? " ✓" : late ? " · past due" : ` · due ${format(parseISO(s.dueDate), "d MMM")}`}
            </Chip>
          ))}
        />
        <Row
          state={budgetState}
          title="Budgets on track"
          detail={budgetDetail}
          to="/simple/budget"
          chips={
            overBudgets.length > 0 &&
            overBudgets.map(({ b, spent }) => (
              <Chip key={b.id} tone="bad">
                {b.name} · +{formatCurrency(spent - b.amount)}
              </Chip>
            ))
          }
        />
        <Row
          state={catState}
          title="Transactions categorised"
          detail={uncategorised === 0 ? "Every transaction has a category and sub category." : `${plural(uncategorised, "transaction")} missing a category or sub category.`}
          to="/simple/spending"
        />
      </div>
      )}
    </section>
  );
};
