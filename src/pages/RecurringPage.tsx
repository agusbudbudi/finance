import { useMemo, useState } from "react";
import { format, parseISO, subMonths } from "date-fns";
import { AlertCircle, CheckCircle2, Copy, Plus, Zap } from "lucide-react";
import { useRecurringStore } from "../stores/useRecurringStore";
import { useAccountsStore } from "../stores/useAccountsStore";
import { RecurringTransaction } from "../types/recurring";
import { formatCurrency } from "../utils/formatters";
import { billForMonth } from "../utils/recurring";
import { MonthSelector } from "../components/common/MonthSelector";
import { BankLogo } from "../components/common/BankLogo";
import { toast } from "../components/common/Toast";
import { CategoryIllustration } from "../components/simple-mode/CategoryIllustration";
import { RecurringDrawer, RecurringPayload, usePaidFrom } from "../components/recurring/RecurringDrawer";
import { PostBillDrawer } from "../components/recurring/PostBillDrawer";
import { EmptyState } from "../components/common/EmptyState";
import { MobileActionBar, PageHeader } from "../components/common/layout";
import { headerActionClass } from "../components/common/Button";
import { plural } from "../utils/plural";

export const RecurringPage = () => {
  const { subscriptions, addSubscription, updateSubscription, deleteSubscription, postTransaction, duplicateFromMonth } =
    useRecurringStore();
  const { accounts } = useAccountsStore();
  const paidFrom = usePaidFrom();

  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));
  const [drawer, setDrawer] = useState<{ mode: "view" | "edit"; id: string | null } | null>(null);
  // Posting replaces the bill drawer (one side panel at a time); from the detail view it returns there.
  const [pending, setPending] = useState<{ id: string; fromView: boolean } | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // Templates belong to one month; posting uses the selected month. Close the drawer when the month
  // changes so a bill from month A can't be posted into month B.
  const changeMonth = (m: string) => {
    setSelectedMonth(m);
    setDrawer(null);
    setPending(null);
  };

  const monthLabel = format(parseISO(`${selectedMonth}-01`), "MMMM yyyy");
  const prevMonth = format(subMonths(parseISO(`${selectedMonth}-01`), 1), "yyyy-MM");
  const prevMonthName = format(parseISO(`${prevMonth}-01`), "MMMM");

  const monthSubs = useMemo(
    () => subscriptions.filter((s) => s.month === selectedMonth).sort((a, b) => a.dueDay - b.dueDay),
    [subscriptions, selectedMonth],
  );
  const prevCount = useMemo(() => subscriptions.filter((s) => s.month === prevMonth).length, [subscriptions, prevMonth]);

  // What each template costs this month (weekly = amount × occurrences, yearly only in its due month).
  const bills = useMemo(
    () => new Map(monthSubs.map((s) => [s.id, billForMonth(s, selectedMonth)])),
    [monthSubs, selectedMonth],
  );

  const stats = useMemo(() => {
    const due = monthSubs.filter((s) => s.isActive && bills.get(s.id)!.isDue);
    const amountOf = (s: RecurringTransaction) => bills.get(s.id)!.amount;
    const posted = due.filter((s) => s.lastPosted === selectedMonth);
    const total = due.reduce((sum, s) => sum + amountOf(s), 0);
    const postedAmount = posted.reduce((sum, s) => sum + amountOf(s), 0);
    const highest = due.length ? due.reduce((a, b) => (amountOf(b) > amountOf(a) ? b : a)) : null;
    return {
      total,
      postedAmount,
      postedCount: posted.length,
      pendingAmount: total - postedAmount,
      pendingCount: due.length - posted.length,
      highest,
      highestAmount: highest ? amountOf(highest) : 0,
      pct: total > 0 ? (postedAmount / total) * 100 : 0,
    };
  }, [monthSubs, bills, selectedMonth]);

  const drawerSub = drawer?.id ? subscriptions.find((s) => s.id === drawer.id) ?? null : null;
  const pendingPost = pending ? subscriptions.find((s) => s.id === pending.id) ?? null : null;

  const openAdd = () => setDrawer({ mode: "edit", id: null });

  const handleSave = async (p: RecurringPayload, existingId?: string) => {
    const isBank = accounts.some((a) => a.id === p.accountId);
    const base = {
      ...p,
      accountType: (isBank ? "bank" : "credit_card") as RecurringTransaction["accountType"],
    };
    if (existingId) {
      if (subscriptions.find((s) => s.id === existingId)?.lastPosted === selectedMonth) {
        throw new Error("Posted bills are locked");
      }
      await updateSubscription(existingId, base);
    } else {
      await addSubscription({ ...base, id: crypto.randomUUID(), month: selectedMonth });
    }
  };

  const requestPost = (sub: RecurringTransaction, fromView = false) => {
    if (!sub.isActive) {
      toast.error("This bill is paused", "Edit it and turn Active back on to post it.");
      return;
    }
    if (!billForMonth(sub, selectedMonth).isDue) {
      toast.error("Not due this month", "Yearly bills can only be posted in their due month.");
      return;
    }
    if (!paidFrom(sub.accountId)) {
      toast.error("Paid from is required", "Edit this bill and choose an account or card before posting.");
      return;
    }
    setDrawer(null);
    setPending({ id: sub.id, fromView });
  };

  const closePost = () => {
    const back = pending?.fromView ? pending.id : null;
    setPending(null);
    if (back) setDrawer({ mode: "view", id: back });
  };

  const confirmPost = async () => {
    if (!pendingPost || isPosting) return;
    setIsPosting(true);
    try {
      await postTransaction(pendingPost.id, selectedMonth);
      toast.success("Bill posted", `${pendingPost.name} · ${formatCurrency(billForMonth(pendingPost, selectedMonth).amount)}`);
      closePost();
    } catch {
      toast.error("Couldn't post bill", "Please try again.");
    } finally {
      setIsPosting(false);
    }
  };

  const handleImport = async () => {
    // Guard against double clicks: each run appends a full copy of last month.
    if (isImporting || monthSubs.length > 0) return;
    setIsImporting(true);
    try {
      await duplicateFromMonth(prevMonth, selectedMonth);
      toast.success("Bills imported", `Copied ${prevCount} from ${prevMonthName}`);
    } catch {
      toast.error("Couldn't import bills", "Please try again.");
    } finally {
      setIsImporting(false);
    }
  };

  const pendingPaidFrom = pendingPost ? paidFrom(pendingPost.accountId) : null;

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-8 @container">
        {/* Header */}
        <PageHeader
          title="Bills"
          description={<>Fixed monthly obligations for {monthLabel}.</>}
          actions={
            <>
              <MonthSelector value={selectedMonth} onChange={changeMonth} />
            <button
              type="button"
              onClick={openAdd}
              className={headerActionClass()}
            >
              <Plus className="h-4 w-4" />
              Add recurring
            </button>
            </>
          }
        />

        {/* Summary */}
        <section
          aria-label="Recurring summary"
          className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex flex-col justify-between gap-4">
            <div>
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Due this month</span>
              <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
                {formatCurrency(stats.total)}
              </p>
            </div>
            {stats.highest && (
              <div className="flex items-center justify-between gap-3 rounded-md bg-gray-50 px-3.5 py-2.5 text-xs dark:bg-gray-800/60">
                <span className="inline-flex min-w-0 items-center gap-2 text-gray-500 dark:text-gray-400">
                  Highest bill
                  <span className="truncate font-semibold text-gray-900 dark:text-white">{stats.highest.name}</span>
                </span>
                <span className="shrink-0 font-semibold text-gray-900 tabular-nums dark:text-white">
                  {formatCurrency(stats.highestAmount)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 border-t border-gray-100 pt-5 @3xl:border-l @3xl:border-t-0 @3xl:pl-8 @3xl:pt-0 dark:border-gray-800">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Posted</span>
                <span className="text-base font-bold text-emerald-600 tabular-nums md:text-lg dark:text-emerald-400">
                  {formatCurrency(stats.postedAmount)}
                </span>
                <span className="text-[11px] text-gray-400">{plural(stats.postedCount, "bill")}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Pending</span>
                <span className="text-base font-bold text-gray-900 tabular-nums md:text-lg dark:text-white">
                  {formatCurrency(stats.pendingAmount)}
                </span>
                <span className="text-[11px] text-gray-400">{plural(stats.pendingCount, "bill")}</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${Math.min(stats.pct, 100)}%` }}
                />
              </div>
              <p
                className={`flex items-center gap-1.5 text-xs font-medium ${
                  stats.pendingCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {stats.pendingCount > 0 ? <AlertCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                {stats.pendingCount > 0 ? `${plural(stats.pendingCount, "bill")} to post` : "All clear for this month"}
              </p>
            </div>
          </div>
        </section>

        {/* List */}
        <section
          aria-label="Recurring bills"
          className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-xs md:px-5 dark:border-gray-800 dark:bg-gray-800/40">
            <span className="font-semibold text-gray-700 dark:text-gray-300">
              Bills · {monthSubs.filter((s) => s.lastPosted === selectedMonth).length} of {monthSubs.length} posted
            </span>
            {monthSubs.length === 0 && prevCount > 0 && (
              <button
                type="button"
                onClick={handleImport}
                disabled={isImporting}
                className="inline-flex items-center gap-1.5 font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
              >
                <Copy className="h-3.5 w-3.5" />
                Import from {prevMonthName}
              </button>
            )}
          </div>

          {monthSubs.length === 0 ? (
            <EmptyState
              illustration="calendar"
              title={<>No recurring bills for {monthLabel}</>}
              description={<>Add subscriptions, rent, insurance or loan payments{prevCount > 0 ? ", or copy last month's list" : ""}.</>}
              action={
                <>
                  <button
                  type="button"
                  onClick={openAdd}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary-500 px-4 text-sm font-semibold text-white hover:bg-primary-600"
                >
                  <Plus className="h-4 w-4" />
                  Add recurring
                </button>
                {prevCount > 0 && (
                  <button
                    type="button"
                    onClick={handleImport}
                    disabled={isImporting}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-200 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
                  >
                    <Copy className="h-4 w-4" />
                    Import from {prevMonthName}
                  </button>
                )}
                </>
              }
            />
          ) : (
            <ul className="divide-y divide-gray-50 dark:divide-gray-800">
              {monthSubs.map((sub) => {
                const pf = paidFrom(sub.accountId);
                const isPosted = sub.lastPosted === selectedMonth;
                const isSelected = drawer?.id === sub.id;
                const bill = bills.get(sub.id)!;
                const inactive = !isPosted && (!sub.isActive || !bill.isDue);
                return (
                  <li
                    key={sub.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`View ${sub.name}`}
                    onClick={() => setDrawer({ mode: "view", id: sub.id })}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDrawer({ mode: "view", id: sub.id });
                      }
                    }}
                    className={`flex cursor-pointer items-center gap-3.5 px-4 py-3.5 outline-none transition-colors focus-visible:bg-gray-50 md:px-5 dark:focus-visible:bg-gray-800/40 ${
                      inactive ? "opacity-60" : ""
                    } ${
                      isSelected
                        ? "bg-primary-50/50 dark:bg-primary-900/15"
                        : isPosted
                          ? "bg-emerald-50/30 hover:bg-emerald-50/50 dark:bg-emerald-950/10"
                          : "hover:bg-gray-50/60 dark:hover:bg-gray-800/40"
                    }`}
                  >
                    <CategoryIllustration category={sub.category} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{sub.name}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
                        <span>{sub.category}</span>
                        <span>·</span>
                        <span>{bill.schedule}</span>
                        <span>·</span>
                        {pf ? (
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            <BankLogo name={pf.bank} size={14} />
                            <span className="truncate">{pf.label}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Paid from required
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 text-right text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                      {formatCurrency(bill.occurrences > 1 ? bill.amount : sub.amount)}
                      {bill.occurrences > 1 && (
                        <span className="block text-[11px] font-normal text-gray-400">
                          {formatCurrency(sub.amount)} × {bill.occurrences}
                        </span>
                      )}
                    </span>
                    {isPosted ? (
                      <span
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
                        title={`Posted for ${monthLabel}`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Posted</span>
                      </span>
                    ) : inactive ? (
                      <span className="inline-flex h-8 shrink-0 items-center rounded-md bg-gray-100 px-2.5 text-xs font-semibold text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                        {!sub.isActive ? "Paused" : "Not due"}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          requestPost(sub);
                        }}
                        aria-label={`Post ${sub.name}`}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-primary-500 px-2.5 text-xs font-semibold text-white hover:bg-primary-600"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Post</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <RecurringDrawer
        isOpen={!!drawer}
        onClose={() => setDrawer(null)}
        mode={drawer?.mode ?? "edit"}
        subscription={drawerSub}
        selectedMonth={selectedMonth}
        onSave={handleSave}
        onDelete={(sub) => deleteSubscription(sub.id)}
        onPost={(sub) => requestPost(sub, true)}
      />

      {/* Post confirmation */}
      <PostBillDrawer
        bill={pendingPost}
        month={selectedMonth}
        paidFrom={pendingPaidFrom}
        isPosting={isPosting}
        onCancel={closePost}
        onConfirm={confirmPost}
      />

      {/* Mobile sticky action */}
      <MobileActionBar>
        <button
          type="button"
          onClick={openAdd}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
        >
          <Plus className="h-5 w-5" />
          Add recurring
        </button>
      </MobileActionBar>
    </div>
  );
};
