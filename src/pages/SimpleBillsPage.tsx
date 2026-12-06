import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { AlertCircle, CheckCircle2, Plus, Undo2 } from "lucide-react";
import { useBillStore } from "../stores/useBillStore";
import { useSimpleTransactionStore } from "../stores/useSimpleTransactionStore";
import { useUIStore } from "../stores/useUIStore";
import type { Bill } from "../types/bill";
import { billsForMonth, type BillMonth, type BillStatus } from "../utils/billMatch";
import { billForMonth } from "../utils/recurring";
import { formatCurrency } from "../utils/formatters";
import { plural } from "../utils/plural";
import { BankLogo } from "../components/common/BankLogo";
import { MonthSelector } from "../components/common/MonthSelector";
import { EmptyState, emptyPrimaryBtn } from "../components/common/EmptyState";
import { MobileActionBar, PageHeader } from "../components/common/layout";
import { StatusBadge, type BadgeTone } from "../components/common/StatusBadge";
import { headerActionClass } from "../components/common/Button";
import { RowActions } from "../components/common/RowActions";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { toast } from "../components/common/Toast";
import { SimpleBillDrawer, type BillPayload } from "../components/simple-mode/SimpleBillDrawer";
import { CategoryIllustration } from "../components/simple-mode/CategoryIllustration";
import { BillsArt } from "../components/dashboard/HeroArt";

const monthLabel = (m: string) => format(parseISO(`${m}-01`), "MMMM yyyy");
const dayLabel = (d: string) => format(parseISO(d), "d MMM");

const statusBadge = (r: BillMonth): { tone: BadgeTone; label: string } => {
  const labels: Record<BillStatus, { tone: BadgeTone; label: string }> = {
    paid: { tone: "success", label: "Paid" },
    "partly-paid": { tone: "warning", label: `${r.matches.length} of ${r.occurrences} found` },
    manual: { tone: "info", label: "Marked paid" },
    upcoming: { tone: "neutral", label: r.dueDate ? `Due ${dayLabel(r.dueDate)}` : "Upcoming" },
    missing: { tone: "danger", label: "Not found" },
    "not-due": { tone: "neutral", label: "Not due this month" },
    paused: { tone: "neutral", label: "Paused" },
  };
  return labels[r.status];
};

/** Order on the page: what needs a look first, then the rest by due date. */
const RANK: Record<BillStatus, number> = {
  missing: 0,
  "partly-paid": 1,
  upcoming: 2,
  manual: 3,
  paid: 4,
  "not-due": 5,
  paused: 6,
};

export const SimpleBillsPage = () => {
  const { bills, addBill, updateBill, deleteBill, setManuallyPaid } = useBillStore();
  const transactions = useSimpleTransactionStore((s) => s.transactions);
  const month = useUIStore((s) => s.simpleMonth);
  const setMonth = useUIStore((s) => s.setSimpleMonth);
  const [drawer, setDrawer] = useState<{ bill: Bill | null; mode?: "view" | "edit" } | null>(null);
  const today = format(new Date(), "yyyy-MM-dd");

  const rows = useMemo(
    () =>
      billsForMonth(bills, transactions, month, today).sort(
        (a, b) => RANK[a.status] - RANK[b.status] || (a.dueDate ?? "").localeCompare(b.dueDate ?? ""),
      ),
    [bills, transactions, month, today],
  );
  const due = rows.filter((r) => r.isDue);
  const expected = due.reduce((s, r) => s + r.expected, 0);
  const found = due.reduce((s, r) => s + r.paidTotal, 0);
  const settled = due.filter((r) => r.status === "paid" || r.status === "manual").length;
  const missing = due.filter((r) => r.status === "missing").length;
  const upcomingCount = due.filter((r) => r.status === "upcoming" || r.status === "partly-paid").length;
  const highest = due
    .filter((r) => r.expected > 0)
    .reduce<BillMonth | null>((top, r) => (!top || r.expected > top.expected ? r : top), null);
  const settledPct = due.length > 0 ? (settled / due.length) * 100 : 0;

  const handleSave = async (payload: BillPayload, id?: string) => {
    try {
      if (id) {
        await updateBill(id, payload);
        toast.success("Bill updated", payload.name);
      } else {
        await addBill({ ...payload, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
        toast.success("Bill added", payload.name);
      }
    } catch (e) {
      toast.error("Couldn't save bill", "Please try again.");
      throw e;
    }
  };

  const handleDelete = async (bill: Bill) => {
    const ok = await confirmDialog({
      title: `Delete ${bill.name}?`,
      description: "Only the bill is removed. Transactions that paid it stay in Spending.",
      confirmLabel: "Delete bill",
    });
    if (!ok) return;
    await deleteBill(bill.id);
    setDrawer(null);
    toast.success("Bill deleted", bill.name);
  };

  const toggleManual = async (r: BillMonth) => {
    const paid = r.status !== "manual";
    await setManuallyPaid(r.bill.id, month, paid);
    toast.success(paid ? "Marked paid" : "Mark removed", `${r.bill.name} · ${monthLabel(month)}`);
  };

  const drawerEl = (
    <SimpleBillDrawer
      isOpen={drawer !== null}
      onClose={() => setDrawer(null)}
      bill={drawer?.bill ?? null}
      mode={drawer?.mode ?? "edit"}
      onModeChange={(next) =>
        setDrawer((prev) => (prev ? { ...prev, mode: next } : null))
      }
      month={month}
      onToggleManual={toggleManual}
      onSave={handleSave}
      onDelete={handleDelete}
    />
  );

  if (bills.length === 0) {
    return (
      <div className="flex w-full items-start">
        <div className="min-w-0 flex-1 space-y-5 pb-8 @container">
          <PageHeader title="Bills" description="Recurring bills, checked off against your imported transactions." />
          <div className="rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
            <EmptyState
              illustration="calendar"
              title="No bills yet"
              description="Add the bills you pay every month, week or year. Each month they're ticked off when a matching transaction comes in from your statements, so nothing is posted twice."
              className="py-16"
              action={
                <button type="button" onClick={() => setDrawer({ bill: null })} className={emptyPrimaryBtn}>
                  <Plus className="h-4 w-4" />
                  Add bill
                </button>
              }
            />
          </div>
        </div>
        {drawerEl}
      </div>
    );
  }

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-8 @container">
        <PageHeader
          title="Bills"
          description="Recurring bills, checked off against your imported transactions."
          actions={
            <>
              <MonthSelector value={month} onChange={setMonth} />
              <button type="button" onClick={() => setDrawer({ bill: null })} className={headerActionClass()}>
                <Plus className="h-4 w-4" />
                Add bill
              </button>
            </>
          }
        />

        {/* Summary */}
        <section
          aria-label="Bills summary"
          className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <BillsArt size={52} />
              <div className="min-w-0 flex-1">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  Expected · {monthLabel(month)}
                </span>
                <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
                  {formatCurrency(expected)}
                </p>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Across {plural(due.length, "due bill")}
                </p>
              </div>
            </div>
            {highest && (
              <div className="flex items-center justify-between gap-3 rounded-md bg-gray-50 px-3.5 py-2.5 text-xs dark:bg-gray-800/60">
                <span className="inline-flex min-w-0 items-center gap-2 text-gray-500 dark:text-gray-400">
                  Highest bill
                  <span className="truncate font-semibold text-gray-900 dark:text-white">
                    {highest.bill.name}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-gray-900 tabular-nums dark:text-white">
                  {formatCurrency(highest.expected)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 border-t border-gray-100 pt-5 @3xl:border-l @3xl:border-t-0 @3xl:pl-8 @3xl:pt-0 dark:border-gray-800">
            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Found</span>
                <span className="text-base font-bold text-emerald-600 tabular-nums md:text-lg dark:text-emerald-400">
                  {formatCurrency(found)}
                </span>
                <span className="text-[11px] text-gray-400">in transactions</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Settled</span>
                <span className="text-base font-bold text-gray-900 tabular-nums md:text-lg dark:text-white">
                  {settled} <span className="text-xs font-medium text-gray-400">/ {due.length}</span>
                </span>
                <span className="text-[11px] text-gray-400">paid or marked</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Not found</span>
                <span
                  className={`text-base font-bold tabular-nums md:text-lg ${
                    missing ? "text-rose-600 dark:text-rose-400" : "text-gray-900 dark:text-white"
                  }`}
                >
                  {missing}
                </span>
                <span className="text-[11px] text-gray-400">
                  {upcomingCount > 0 ? `${upcomingCount} upcoming` : "due bills"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    missing > 0 && settled === 0 ? "bg-rose-500" : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.min(settledPct, 100)}%` }}
                />
              </div>
              <p
                className={`flex items-center gap-1.5 text-xs font-medium ${
                  missing > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : due.length > 0 && settled === due.length
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {missing > 0 || upcomingCount > 0 ? (
                  <AlertCircle className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {due.length === 0
                  ? "No active bills due this month"
                  : missing > 0
                    ? `${plural(missing, "bill")} not found yet`
                    : settled === due.length
                      ? `All settled for ${monthLabel(month)}`
                      : `${plural(due.length - settled, "bill")} waiting to settle`}
              </p>
            </div>
          </div>
        </section>

        {missing > 0 && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            "Not found" means no transaction this month matches the bill's keyword or category and amount. Import the
            statement it was paid from, or check the bill's keyword, or mark it paid if it was paid outside any statement.
          </p>
        )}

        {/* Bills */}
        <div className="divide-y divide-gray-100 overflow-hidden rounded-lg border border-gray-100 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-900">
          {rows.map((r) => {
            const badge = statusBadge(r);
            const schedule = billForMonth(r.bill, month).schedule;
            const canMark = r.isDue && r.status !== "paid";
            return (
              <div
                key={r.bill.id}
                role="button"
                tabIndex={0}
                onClick={() => setDrawer({ bill: r.bill, mode: "view" })}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setDrawer({ bill: r.bill, mode: "view" });
                  }
                }}
                className={`group flex cursor-pointer flex-wrap items-start gap-x-4 gap-y-2 p-4 transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40 ${r.isDue ? "" : "opacity-60"}`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <CategoryIllustration category={r.bill.category} type="expense" size={36} className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-gray-900 dark:text-white">{r.bill.name}</p>
                      <StatusBadge tone={badge.tone}>
                        {r.status === "paid" && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                        {badge.label}
                      </StatusBadge>
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-gray-500 dark:text-gray-400">
                      <span>{schedule}</span>
                      {r.bill.paidWith && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <BankLogo name={r.bill.paidWith} size={14} />
                            {r.bill.paidWith}
                          </span>
                        </>
                      )}
                    </p>
                    {r.matches.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {r.matches.map((t) => {
                          const diff = r.bill.amount > 0 ? t.amount - r.bill.amount : 0;
                          return (
                            <li key={t.id} className="flex flex-wrap items-center gap-x-1.5 text-xs text-gray-600 dark:text-gray-300">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                              <span>Paid {dayLabel(t.date)}</span>
                              <span>·</span>
                              <span className="font-medium tabular-nums">{formatCurrency(t.amount)}</span>
                              {diff !== 0 && (
                                <span className="text-amber-600 dark:text-amber-400">
                                  ({diff > 0 ? "+" : "−"}
                                  {formatCurrency(Math.abs(diff))} vs expected)
                                </span>
                              )}
                              <span>·</span>
                              <span className="truncate">
                                {t.fromCC ? t.creditCardName || "Credit card" : t.fromBank}
                                {t.description ? ` · ${t.description}` : ""}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <div className="text-right">
                    <p className="font-semibold text-gray-900 tabular-nums dark:text-white">
                      {r.bill.amount > 0 ? formatCurrency(r.isDue ? r.expected : r.bill.amount) : "Any amount"}
                    </p>
                    {r.occurrences > 1 && <p className="text-[11px] text-gray-400">{plural(r.occurrences, "charge")}</p>}
                  </div>
                  {canMark && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleManual(r);
                      }}
                      title={r.status === "manual" ? "Remove the paid mark" : "Paid outside any statement (e.g. cash)"}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-gray-800"
                    >
                      {r.status === "manual" ? <Undo2 className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      {r.status === "manual" ? "Undo" : "Mark paid"}
                    </button>
                  )}
                  <RowActions
                    onEdit={() => setDrawer({ bill: r.bill, mode: "edit" })}
                    editLabel={`Edit ${r.bill.name}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {drawerEl}

      <MobileActionBar>
        <button
          type="button"
          onClick={() => setDrawer({ bill: null })}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
        >
          <Plus className="h-5 w-5" />
          Add bill
        </button>
      </MobileActionBar>
    </div>
  );
};
