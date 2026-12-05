import { useMemo, useState } from "react";
import { addMonths, differenceInCalendarDays, format, parseISO } from "date-fns";
import { AlertCircle, CalendarCheck, CalendarDays, CheckCircle2, Edit2, Plus, Trash2 } from "lucide-react";
import { useCreditCardStore } from "../stores/useCreditCardStore";
import { useExpenseStore } from "../stores/useExpenseStore";
import { CreditCardStatement, CreditCardTransaction } from "../types/creditCard";
import { formatCurrency } from "../utils/formatters";
import { dueDateFor } from "../utils/recurring";
import { BankLogo } from "../components/common/BankLogo";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { toast } from "../components/common/Toast";
import { CategoryIllustration } from "../components/simple-mode/CategoryIllustration";
import {
  CreditCardDrawer,
  ProfilePayload,
  UsagePayload,
  usageIllustration,
  usageLabel,
} from "../components/credit-card/CreditCardDrawer";
import { EmptyState, emptyPrimaryBtn } from "../components/common/EmptyState";
import { MobileActionBar, PageHeader } from "../components/common/layout";
import { SegmentedControl } from "../components/common/SegmentedControl";
import { buttonClass, headerActionClass, ButtonSpinner } from "../components/common/Button";
import { StatusBadge } from "../components/common/StatusBadge";
import { plural } from "../utils/plural";

const safeDate = (s: string) => {
  try {
    const d = parseISO(s);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
};

/** Next statement date (this month if it hasn't passed, else next month) and the due date after it. */
const nextCycle = (statementDay: number, dueDay: number) => {
  const today = new Date();
  const thisMonth = format(today, "yyyy-MM");
  let stmt = parseISO(dueDateFor(thisMonth, statementDay));
  if (differenceInCalendarDays(stmt, today) < 0) stmt = parseISO(dueDateFor(format(addMonths(today, 1), "yyyy-MM"), statementDay));
  const due = parseISO(dueDateFor(format(addMonths(stmt, 1), "yyyy-MM"), dueDay));
  return { stmt, due };
};

const statementStatus = (s: CreditCardStatement) => {
  if (s.isPaid) return { tone: "paid" as const, label: "Paid" };
  const due = safeDate(s.dueDate);
  if (!due) return { tone: "unpaid" as const, label: "Unpaid" };
  const days = differenceInCalendarDays(due, new Date());
  if (days < 0) return { tone: "overdue" as const, label: `${Math.abs(days)}d overdue` };
  if (days === 0) return { tone: "soon" as const, label: "Due today" };
  if (days <= 3) return { tone: "soon" as const, label: `Due in ${days}d` };
  return { tone: "unpaid" as const, label: "Unpaid" };
};

const TONE = { paid: "success", unpaid: "neutral", soon: "warning", overdue: "danger" } as const;

export const CreditCardPage = () => {
  const { cards, updateCard, addCard, addTransaction, removeTransaction, markStatementPaid, closeCycle } = useCreditCardStore();
  const { expenses } = useExpenseStore();
  const card = cards[0]; // One card by design.

  const [drawer, setDrawer] = useState<"usage" | "profile" | "view" | null>(null);
  const [viewTxId, setViewTxId] = useState<string | null>(null);
  const openTx = (id: string) => {
    setViewTxId(id);
    setDrawer("view");
  };
  const [tab, setTab] = useState<"cycle" | "statements">("cycle");

  const txs = useMemo(
    () => [...(card?.currentMonth.transactions ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [card],
  );
  const statements = useMemo(
    () => [...(card?.statements ?? [])].sort((a, b) => b.month.localeCompare(a.month)),
    [card],
  );
  const viewTx = viewTxId ? txs.find((t) => t.id === viewTxId) ?? null : null;
  const attention = statements
    .map((s) => ({ s, st: statementStatus(s) }))
    .filter(({ st }) => st.tone === "overdue" || st.tone === "soon");

  const handleSaveProfile = async (p: ProfilePayload) => {
    try {
      const billingCycle = { statementDate: p.statementDate, dueDate: p.dueDate };
      if (card) {
        await updateCard(card.id, {
          bank: p.bank,
          cardName: p.cardName,
          lastFourDigits: p.lastFourDigits,
          creditLimit: p.creditLimit,
          billingCycle,
        });
        toast.success("Card updated", p.cardName);
      } else {
        await addCard({
          id: crypto.randomUUID(),
          bank: p.bank,
          cardName: p.cardName,
          lastFourDigits: p.lastFourDigits,
          creditLimit: p.creditLimit,
          billingCycle,
          statements: [],
          currentMonth: { spent: 0, availableCredit: p.creditLimit, utilizationRate: 0, transactions: [] },
        });
        toast.success("Card created", p.cardName);
      }
    } catch (e) {
      toast.error("Couldn't save card", "Please try again.");
      throw e;
    }
  };

  const handleLogUsage = async (u: UsagePayload) => {
    if (!card) return;
    try {
      await addTransaction(card.id, {
        id: crypto.randomUUID(),
        date: new Date().toISOString(),
        merchant: u.merchant,
        category: u.category,
        amount: u.amount,
      });
      toast.success("Usage logged", `${u.merchant} · ${formatCurrency(u.amount)}`);
    } catch (e) {
      toast.error("Couldn't log usage", "Please try again.");
      throw e;
    }
  };

  const handleDeleteTx = async (tx: CreditCardTransaction) => {
    if (!card) return;
    // Charges mirrored from an expense share its id; removing only the card side would desync them.
    if (expenses.some((e) => e.id === tx.id)) {
      toast.error("Linked to an expense", "Delete it in Spending — the card charge is removed with it.");
      return;
    }
    const ok = await confirmDialog({
      title: `Remove "${tx.merchant}"?`,
      description: `${formatCurrency(tx.amount)} is taken off the current cycle and the remaining limit goes back up.`,
    });
    if (!ok) return;
    try {
      await removeTransaction(card.id, tx.id);
      if (viewTxId === tx.id) setDrawer(null);
      toast.success("Usage removed", tx.merchant);
    } catch {
      toast.error("Couldn't remove usage", "Please try again.");
    }
  };

  const [closingCycle, setClosingCycle] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);

  const handleCloseCycle = async () => {
    if (!card || txs.length === 0) return;
    const dueLabel = format(parseISO(dueDateFor(format(addMonths(new Date(), 1), "yyyy-MM"), card.billingCycle.dueDate)), "d MMM yyyy");
    const ok = await confirmDialog({
      title: "Close this cycle?",
      description: `${plural(txs.length, "charge")} totalling ${formatCurrency(card.currentMonth.spent)} ${txs.length === 1 ? "becomes" : "become"} this month's statement, due ${dueLabel}. The cycle restarts empty. Billed charges can no longer be edited or removed.`,
      confirmLabel: "Close cycle",
      tone: "default",
    });
    if (!ok) return;
    setClosingCycle(true);
    try {
      const st = await closeCycle(card.id);
      setTab("statements");
      toast.success("Cycle closed", `${monthName(st.month)} statement · ${formatCurrency(st.totalSpent)}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "exists") toast.error("Already closed this month", "This month already has a statement.");
      else if (msg === "empty") toast.error("Nothing to bill", "The current cycle has no charges.");
      else toast.error("Couldn't close the cycle", "Please try again.");
    } finally {
      setClosingCycle(false);
    }
  };

  const handlePay = async (s: CreditCardStatement) => {
    if (!card) return;
    const ok = await confirmDialog({
      title: `Mark ${monthName(s.month)} bill as paid?`,
      description: `Records ${formatCurrency(s.totalSpent)} as paid in full. This only updates the statement status; it doesn't move money between accounts.`,
      confirmLabel: "Mark as paid",
      tone: "default",
    });
    if (!ok) return;
    setPayingId(s.id);
    try {
      await markStatementPaid(card.id, s.id);
      toast.success("Statement paid", `${monthName(s.month)} · ${formatCurrency(s.totalSpent)}`);
    } catch {
      toast.error("Couldn't update statement", "Please try again.");
    } finally {
      setPayingId(null);
    }
  };

  const drawerEl = (
    <CreditCardDrawer
      mode={drawer === "view" && !viewTx ? null : drawer}
      card={card}
      transaction={viewTx}
      transactionLinked={!!viewTx && expenses.some((e) => e.id === viewTx.id)}
      onDeleteTransaction={handleDeleteTx}
      onClose={() => setDrawer(null)}
      onSaveProfile={handleSaveProfile}
      onLogUsage={handleLogUsage}
    />
  );

  /* ── No card yet ── */
  if (!card) {
    return (
      <div className="flex w-full items-start">
        <div className="min-w-0 flex-1 space-y-5 pb-8 @container">
          <header>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Credit Card</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Track usage, limit and statements for your card.</p>
          </header>
          <div className="rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
            <EmptyState
              illustration="card"
              title="No credit card set up"
              description="Add your card's limit and billing cycle to track usage and due dates."
              className="py-16"
              action={
                <button type="button" onClick={() => setDrawer("profile")} className={emptyPrimaryBtn}>
                  <Plus className="h-4 w-4" />
                  Set up card
                </button>
              }
            />
          </div>
        </div>
        {drawerEl}
      </div>
    );
  }

  const { spent, availableCredit, utilizationRate } = card.currentMonth;
  const util = utilizationRate * 100;
  const utilTone = util > 70 ? "rose" : util > 30 ? "amber" : "emerald";
  const { stmt, due } = nextCycle(card.billingCycle.statementDate, card.billingCycle.dueDate);
  const daysToStmt = differenceInCalendarDays(stmt, new Date());

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-8 @container">
        {/* Header */}
        <PageHeader
          title="Credit Card"
          description={<>{card.cardName} · assumes full payment every month.</>}
          actions={
            <>
              <button type="button" onClick={() => setDrawer("profile")} className={headerActionClass("secondary")}>
                <Edit2 className="h-4 w-4" />
                Edit card
              </button>
              <button type="button" onClick={() => setDrawer("usage")} className={headerActionClass()}>
                <Plus className="h-4 w-4" />
                Log usage
              </button>
            </>
          }
        />

        {/* Statements needing attention */}
        {attention.map(({ s, st }) => (
          <div
            key={s.id}
            role="alert"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 ${
              st.tone === "overdue"
                ? "border-rose-200 bg-rose-50/70 dark:border-rose-900/50 dark:bg-rose-950/30"
                : "border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/30"
            }`}
          >
            <div className="flex items-start gap-3">
              <AlertCircle className={`mt-0.5 h-4 w-4 shrink-0 ${st.tone === "overdue" ? "text-rose-600" : "text-amber-600"}`} />
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {monthName(s.month)} bill · {formatCurrency(s.totalSpent)}
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-300">
                  {st.label} — due {safeDate(s.dueDate) ? format(safeDate(s.dueDate)!, "d MMM yyyy") : s.dueDate}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handlePay(s)}
              disabled={payingId !== null}
              aria-busy={payingId === s.id || undefined}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-white px-3 disabled:cursor-not-allowed disabled:opacity-60 text-sm font-semibold text-gray-900 ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-gray-900 dark:text-white dark:ring-gray-700"
            >
              {payingId === s.id && <ButtonSpinner />}
              Mark as paid
            </button>
          </div>
        ))}

        {/* Card + summary */}
        <section
          aria-label="Card summary"
          className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-[minmax(0,20rem)_1fr] @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
        >
          {/* Card visual */}
          <div className="relative flex aspect-[1.586] w-full flex-col justify-between overflow-hidden rounded-xl bg-gray-900 p-5 text-white shadow-[0_16px_40px_-12px_rgba(9,21,51,0.35)] dark:bg-gray-800">
            <img
              src="/finance-logo.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 -right-8 h-40 w-40 opacity-[0.08] brightness-0 invert"
            />
            <div className="relative flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                {/* White mono logo so dark brand marks stay visible on the dark card */}
                <BankLogo name={card.bank} size={22} mono />
                {card.bank}
              </span>
              <span className="h-6 w-9 rounded-md bg-gradient-to-br from-amber-200 to-amber-400 opacity-90" aria-hidden="true" />
            </div>
            <div className="relative">
              <p className="text-[11px] text-white/50">{card.cardName}</p>
              <p className="mt-1 font-mono text-lg tracking-[0.2em]">
                •••• •••• •••• <span className="text-white">{card.lastFourDigits}</span>
              </p>
            </div>
            <div className="relative flex gap-6 text-[11px]">
              <div>
                <p className="text-white/50">Statement</p>
                <p className="font-semibold">Day {card.billingCycle.statementDate}</p>
              </div>
              <div>
                <p className="text-white/50">Due</p>
                <p className="font-semibold">Day {card.billingCycle.dueDate}, next month</p>
              </div>
            </div>
          </div>

          {/* Numbers */}
          <div className="flex min-w-0 flex-col justify-between gap-5">
            <div>
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Current cycle usage</span>
              <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
                {formatCurrency(spent)}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>Limit used</span>
                <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
                  {util.toFixed(util < 10 ? 1 : 0)}% of {formatCurrency(card.creditLimit)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    utilTone === "rose" ? "bg-rose-500" : utilTone === "amber" ? "bg-amber-500" : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.min(util, 100)}%` }}
                />
              </div>
              <p
                className={`flex items-center gap-1.5 text-xs font-medium ${
                  utilTone === "rose"
                    ? "text-rose-600 dark:text-rose-400"
                    : utilTone === "amber"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {utilTone === "emerald" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                {utilTone === "emerald"
                  ? "Healthy — under 30% of your limit"
                  : utilTone === "amber"
                    ? "Above 30% — keeping it lower helps your credit health"
                    : "High usage — over 70% of your limit"}
              </p>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Remaining</p>
                <p className="text-sm font-bold text-gray-900 tabular-nums md:text-base dark:text-white">
                  {formatCurrency(availableCredit)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Next statement</p>
                <p className="text-sm font-bold text-gray-900 md:text-base dark:text-white">{format(stmt, "d MMM")}</p>
                <p className="text-[11px] text-gray-400">{daysToStmt === 0 ? "today" : `in ${daysToStmt}d`}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Pay by</p>
                <p className="text-sm font-bold text-gray-900 md:text-base dark:text-white">{format(due, "d MMM")}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl
            mode="tabs"
            aria-label="Card activity"
            value={tab}
            onChange={setTab}
            options={[
              { value: "cycle", label: `Current cycle (${txs.length})` },
              { value: "statements", label: `Statements (${statements.length})` },
            ]}
          />
          {tab === "cycle" && txs.length > 0 && (
            <button type="button" onClick={handleCloseCycle} disabled={closingCycle} aria-busy={closingCycle || undefined} className={buttonClass("secondary", "md")}>
              {closingCycle ? <ButtonSpinner /> : <CalendarCheck className="h-4 w-4" />}
              Close cycle
            </button>
          )}
        </div>

        <section className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
          {tab === "cycle" ? (
            txs.length === 0 ? (
              <EmptyState illustration="transactions" title="No usage this cycle" description="Logged card purchases show up here until the statement closes." />
            ) : (
              <ul className="divide-y divide-gray-50 dark:divide-gray-800">
                {txs.map((tx) => {
                  const linked = expenses.some((e) => e.id === tx.id);
                  const d = safeDate(tx.date);
                  return (
                    <li
                      key={tx.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`View ${tx.merchant}`}
                      onClick={() => openTx(tx.id)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openTx(tx.id);
                        }
                      }}
                      className={`group flex cursor-pointer items-center gap-3.5 px-4 py-3.5 outline-none transition-colors focus-visible:bg-gray-50 md:px-5 dark:focus-visible:bg-gray-800/40 ${
                        drawer === "view" && viewTxId === tx.id
                          ? "bg-primary-50/50 dark:bg-primary-900/15"
                          : "hover:bg-gray-50/60 dark:hover:bg-gray-800/40"
                      }`}
                    >
                      <CategoryIllustration category={usageIllustration(tx.category)} size={40} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{tx.merchant}</p>
                        <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                          {usageLabel(tx.category)}
                          {d ? ` · ${format(d, "d MMM")}` : ""}
                          {linked ? " · from Transactions" : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                        {formatCurrency(tx.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTx(tx);
                        }}
                        aria-label={`Remove ${tx.merchant}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 dark:hover:bg-rose-900/20"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )
          ) : statements.length === 0 ? (
            <EmptyState illustration="calendar" title="No statements yet" description="Past statements imported or closed for this card appear here." />
          ) : (
            <ul className="divide-y divide-gray-50 dark:divide-gray-800">
              {statements.map((s) => {
                const st = statementStatus(s);
                const d = safeDate(s.dueDate);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-3.5 px-4 py-3.5 md:px-5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                      <CalendarDays className="h-[18px] w-[18px]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">{monthName(s.month)} statement</p>
                      <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                        Due {d ? format(d, "d MMM yyyy") : s.dueDate}
                        {s.isPaid && s.paidAt && safeDate(s.paidAt) ? ` · paid ${format(safeDate(s.paidAt)!, "d MMM")}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                      {formatCurrency(s.totalSpent)}
                    </span>
                    <StatusBadge tone={TONE[st.tone]}>{st.label}</StatusBadge>
                    {!s.isPaid && (
                      <button
                        type="button"
                        onClick={() => handlePay(s)}
                        disabled={payingId !== null}
                        aria-busy={payingId === s.id || undefined}
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-primary-500 px-3 disabled:cursor-not-allowed disabled:opacity-60 text-xs font-semibold text-white hover:bg-primary-600"
                      >
                        {payingId === s.id && <ButtonSpinner />}
                        Mark paid
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {drawerEl}

      {/* Mobile sticky actions */}
      <MobileActionBar>
        <button
          type="button"
          onClick={() => setDrawer("profile")}
          aria-label="Edit card"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-700 dark:border-gray-800 dark:text-gray-200"
        >
          <Edit2 className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setDrawer("usage")}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
        >
          <Plus className="h-5 w-5" />
          Log usage
        </button>
      </MobileActionBar>
    </div>
  );
};

const monthName = (m: string) => {
  const d = safeDate(`${m}-01`);
  return d ? format(d, "MMMM yyyy") : m;
};
