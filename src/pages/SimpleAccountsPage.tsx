import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { AlertCircle, ArrowDownRight, ArrowUpRight, CheckCircle2, ChevronDown, FileText, Plus, Upload } from "lucide-react";
import { useAccountsStore } from "../stores/useAccountsStore";
import { useStatementStore } from "../stores/useStatementStore";
import { useSimpleTransactionStore } from "../stores/useSimpleTransactionStore";
import { useUIStore } from "../stores/useUIStore";
import { useSimpleModeConfig } from "../hooks/useSimpleModeConfig";
import type { Account } from "../types/account";
import type { StatementBank } from "../services/import/statementTypes";
import { accountMonth, currentBalance, unmatchedBankNames, type AccountMonth } from "../utils/accountBalance";
import { isInvestmentAccount } from "../utils/simpleInvestment";
import { formatCurrency } from "../utils/formatters";
import { plural } from "../utils/plural";
import { BankLogo } from "../components/common/BankLogo";
import { Collapsible } from "../components/common/Collapsible";
import { SegmentedControl } from "../components/common/SegmentedControl";
import { MonthSelector } from "../components/common/MonthSelector";
import { EmptyState, emptyPrimaryBtn } from "../components/common/EmptyState";
import { MobileActionBar, PageHeader } from "../components/common/layout";
import { StatusBadge } from "../components/common/StatusBadge";
import { buttonClass, headerActionClass } from "../components/common/Button";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { toast } from "../components/common/Toast";
import { ACCOUNT_TYPE_OPTIONS } from "../components/buckets/AccountDrawer";
import { SimpleAccountDrawer, type AccountPayload } from "../components/simple-mode/SimpleAccountDrawer";
import { StatementImportModal } from "../components/simple-mode/StatementImportModal";
import { LiquidAssetsArt } from "../components/dashboard/HeroArt";

/** Banks the e-statement import can read. */
const STATEMENT_BANKS: StatementBank[] = ["Jago", "BCA", "SeaBank", "Blu"];
const statementBankOf = (account: Account) =>
  STATEMENT_BANKS.find((b) => b.toLowerCase() === account.bank.trim().toLowerCase());

/** Accounts are listed by kind of account. Savings and checking are both plain bank accounts. */
const ACCOUNT_GROUPS: { key: string; label: string; types: Account["type"][] }[] = [
  { key: "bank", label: "Bank accounts", types: ["savings", "checking"] },
  { key: "ewallet", label: "E-wallets", types: ["ewallet"] },
  { key: "deposit", label: "Time deposits", types: ["deposit"] },
  { key: "investment", label: "Investments", types: ["investment"] },
];

const typeLabel = (t: string) => ACCOUNT_TYPE_OPTIONS.find((o) => o.value === t)?.label ?? t;
const monthLabel = (m: string) => format(parseISO(`${m}-01`), "MMMM yyyy");
/**
 * Transactions page for one account, with its bank pre-selected. When the statement is higher than
 * the transactions add up to, money in is missing, so Income; otherwise Spending.
 */
const transactionsPath = (account: Account, m: AccountMonth, banks: string[]) => {
  const name = banks.includes(account.name) ? account.name : account.bank;
  const page = m.status === "off" && (m.difference ?? 0) > 0 ? "income" : "spending";
  return `/simple/${page}?bank=${encodeURIComponent(name)}`;
};
const money = (n: number | null) => (n === null ? "-" : formatCurrency(Math.round(n)));

const STATUS: Record<AccountMonth["status"], { tone: "success" | "danger" | "neutral" | "warning"; label: string }> = {
  reconciled: { tone: "success", label: "Reconciled" },
  off: { tone: "danger", label: "Doesn't match" },
  "no-statement": { tone: "neutral", label: "No statement" },
  "no-anchor": { tone: "warning", label: "No starting point" },
};

export const SimpleAccountsPage = () => {
  const { accounts, addAccount, updateAccount, deleteAccount } = useAccountsStore();
  const statements = useStatementStore((s) => s.statements);
  const transactions = useSimpleTransactionStore((s) => s.transactions);
  const { config } = useSimpleModeConfig();

  const month = useUIStore((s) => s.simpleMonth);
  const setMonth = useUIStore((s) => s.setSimpleMonth);
  const [drawer, setDrawer] = useState<{
    account: Account | null;
    mode?: "view" | "edit";
    prefillBank?: string;
  } | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const [filter, setFilter] = useState<"all" | "todo" | "done">("all");
  const [importBank, setImportBank] = useState<{ bank?: StatementBank } | null>(null);

  const rows = useMemo(
    () =>
      accounts.map((a) => ({
        account: a,
        month: accountMonth(a, month, accounts, transactions, statements),
        balance: currentBalance(a, accounts, transactions, statements),
      })),
    [accounts, month, transactions, statements],
  );
  const unmatched = useMemo(() => unmatchedBankNames(accounts, transactions), [accounts, transactions]);

  const known = rows.filter((r) => r.balance !== null);
  const total = known.reduce((s, r) => s + (r.balance ?? 0), 0);
  const reconciled = rows.filter((r) => r.month.status === "reconciled").length;
  const offRows = rows.filter((r) => r.month.status === "off");
  const off = offRows.length;
  const shown = rows.filter((r) =>
    filter === "all" ? true : filter === "done" ? r.month.status === "reconciled" : r.month.status !== "reconciled",
  );
  const groups = ACCOUNT_GROUPS.map((g) => {
    const rowsIn = shown.filter((r) => g.types.includes(r.account.type));
    return { ...g, rows: rowsIn, total: rowsIn.reduce((sum, r) => sum + (r.balance ?? 0), 0) };
  }).filter((g) => g.rows.length > 0);
  const count = (n: number) => <span className="ml-1.5 font-medium text-gray-400">{n}</span>;

  /** Money in minus money out across the accounts that have a balance, for the selected month. */
  const monthChange = known.reduce((s, r) => s + r.month.moneyIn - r.month.moneyOut, 0);
  const monthName = format(parseISO(`${month}-01`), "MMMM");

  /** Share of the total per account, biggest first. Past 7 the rest fold into "Other". */
  const shares = useMemo(() => {
    const pos = rows.filter((r) => (r.balance ?? 0) > 0).sort((a, b) => (b.balance ?? 0) - (a.balance ?? 0));
    const sum = pos.reduce((s, r) => s + (r.balance ?? 0), 0);
    if (sum <= 0) return [];
    const head = pos.slice(0, 7).map((r, i) => ({
      key: r.account.id,
      name: r.account.name,
      value: r.balance ?? 0,
      color: `var(--series-${i + 1})`,
    }));
    const tail = pos.slice(7).reduce((s, r) => s + (r.balance ?? 0), 0);
    const all = tail > 0 ? [...head, { key: "other", name: "Other", value: tail, color: "var(--series-other)" }] : head;
    return all.map((x) => ({ ...x, pct: (x.value / sum) * 100 }));
  }, [rows]);

  /** Banks with an account that has no statement for the month, and whose e-statement we can read. */
  const toImport = useMemo(() => {
    const banks = new Map<StatementBank, string>();
    for (const r of rows) {
      const b = statementBankOf(r.account);
      if (b && (r.month.status === "no-statement" || r.month.status === "no-anchor") && !banks.has(b))
        banks.set(b, r.account.bank);
    }
    return [...banks.entries()];
  }, [rows]);

  const handleSave = async (payload: AccountPayload, id?: string) => {
    try {
      if (id) {
        await updateAccount(id, payload);
        toast.success("Account updated", payload.name);
      } else {
        await addAccount({ id: `acc_${Date.now()}`, ...payload });
        toast.success("Account added", payload.name);
      }
    } catch (e) {
      toast.error("Couldn't save account", "Please try again.");
      throw e;
    }
  };

  const handleDelete = async (account: Account) => {
    const ok = await confirmDialog({
      title: `Delete ${account.name}?`,
      description:
        "Transactions and imported statements stay; they just won't count toward an account until one uses this bank name again. This can't be undone.",
      confirmLabel: "Delete account",
    });
    if (!ok) return;
    try {
      await deleteAccount(account.id);
      setDrawer(null);
      toast.success("Account deleted", account.name);
    } catch {
      toast.error("Couldn't delete account", "Please try again.");
    }
  };

  const bankNames = config?.banks ?? [];
  const bankSuggestions = [...new Set([...(config?.banks ?? []), ...unmatched.map(([n]) => n)])];

  const drawerEl = (
    <>
      <SimpleAccountDrawer
        isOpen={drawer !== null}
        onClose={() => setDrawer(null)}
        account={drawer?.account ?? null}
        mode={drawer?.mode ?? (drawer?.account ? "edit" : "edit")}
        onModeChange={(next) =>
          setDrawer((prev) => (prev ? { ...prev, mode: next } : null))
        }
        month={month}
        prefillBank={drawer?.prefillBank}
        bankSuggestions={bankSuggestions}
        onSave={handleSave}
        onDelete={handleDelete}
      />
      <StatementImportModal isOpen={importBank !== null} bank={importBank?.bank} onClose={() => setImportBank(null)} />
    </>
  );

  const unmatchedBanner = unmatched.length > 0 && (
    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900 dark:text-white">
            {unmatched.length === 1 ? "A bank in your transactions has" : `${unmatched.length} banks in your transactions have`} no account
          </p>
          <p className="text-xs text-gray-600 dark:text-gray-300">Their money in and out isn't in any balance until you add the account.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {unmatched.map(([name, count]) => (
              <button
                key={name}
                type="button"
                onClick={() => setDrawer({ account: null, prefillBank: name })}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-white px-3 text-sm font-medium text-gray-900 ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-gray-900 dark:text-white dark:ring-gray-700"
              >
                <BankLogo name={name} size={18} />
                {name}
                <span className="text-xs text-gray-400">{plural(count, "transaction")}</span>
                <Plus className="h-3.5 w-3.5 text-gray-400" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  /* ── No accounts yet ── */
  if (accounts.length === 0) {
    return (
      <div className="flex w-full items-start">
        <div className="min-w-0 flex-1 space-y-5 pb-8 @container">
          <PageHeader title="Accounts" description="Balances from your e-statements, reconciled each month." />
          {unmatchedBanner}
          <div className="rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
            <EmptyState
              illustration="wallet"
              title="No accounts yet"
              description="Add the bank accounts and e-wallets you import statements from. Their balances come from the statements and your transactions."
              className="py-16"
              action={
                <button type="button" onClick={() => setDrawer({ account: null })} className={emptyPrimaryBtn}>
                  <Plus className="h-4 w-4" />
                  Add account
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
          title="Accounts"
          description="Balances from your e-statements, reconciled each month."
          actions={
            <>
              <MonthSelector value={month} onChange={setMonth} />
              <button type="button" onClick={() => setDrawer({ account: null })} className={headerActionClass()}>
                <Plus className="h-4 w-4" />
                Add account
              </button>
            </>
          }
        />

        {/* Summary */}
        <section
          aria-label="Accounts summary"
          className="grid grid-cols-1 overflow-hidden rounded-lg border border-gray-100 bg-white @2xl:grid-cols-[1fr_22rem] dark:border-gray-800 dark:bg-gray-900"
        >
          {/* Total and where it sits */}
          <div className="min-w-0 p-5">
            <div className="flex items-start gap-3.5">
              <LiquidAssetsArt size={52} />
              <div className="min-w-0 flex-1">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Total balance today</span>
                <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
                  {formatCurrency(Math.round(total))}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                  <span>
                    {known.length === rows.length
                      ? `Across ${plural(rows.length, "account")}`
                      : `${known.length} of ${rows.length} accounts. The rest need a statement or a starting balance`}
                  </span>
                  {Math.round(monthChange) !== 0 && (
                    <span
                      className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                        monthChange > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {monthChange > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                      {monthChange > 0 ? "+" : "−"}
                      {formatCurrency(Math.abs(Math.round(monthChange)))} in {monthName}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {shares.length > 0 && (
              <div className="mt-5">
                <div
                  role="img"
                  aria-label={`Balance by account: ${shares.map((x) => `${x.name} ${x.pct.toFixed(1)}%`).join(", ")}`}
                  className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full"
                >
                  {shares.map((x) => (
                    <div key={x.key} className="h-full min-w-[3px]" style={{ flexGrow: x.value, backgroundColor: x.color }} />
                  ))}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                  {shares.map((x) => (
                    <li key={x.key} className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: x.color }} />
                      <span className="font-medium text-gray-700 dark:text-gray-200">{x.name}</span>
                      <span className="tabular-nums text-gray-400">{x.pct.toFixed(1)}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Reconciliation for the selected month */}
          <div className="min-w-0 space-y-4 border-t border-gray-100 p-5 @2xl:border-t-0 @2xl:border-l dark:border-gray-800">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{monthName} reconciliation</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  <strong className="text-sm font-bold text-gray-900 tabular-nums dark:text-white">{reconciled}</strong> of {rows.length}
                </p>
              </div>
              <div
                role="img"
                aria-label={`${reconciled} of ${rows.length} accounts reconciled for ${monthLabel(month)}`}
                className="mt-2.5 flex gap-1"
              >
                {rows.map((r) => (
                  <span
                    key={r.account.id}
                    title={`${r.account.name}: ${STATUS[r.month.status].label}`}
                    className={`h-1.5 flex-1 rounded-full ${
                      r.month.status === "reconciled"
                        ? "bg-emerald-500"
                        : r.month.status === "off"
                          ? "bg-rose-500"
                          : "bg-gray-200 dark:bg-gray-800"
                    }`}
                  />
                ))}
              </div>
            </div>

            {off > 0 && (
              <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-900/50 dark:bg-rose-950/30">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {off === 1
                      ? `${offRows[0].account.name} is off by ${formatCurrency(Math.abs(Math.round(offRows[0].month.difference ?? 0)))}`
                      : `${off} accounts are off`}
                  </p>
                  <p className="text-xs text-gray-600 dark:text-gray-300">
                    {off === 1
                      ? "Transactions do not match the statement closing."
                      : offRows.map((r) => r.account.name).join(", ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawer({ account: offRows[0].account, mode: "view" })}
                  className="shrink-0 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-300"
                >
                  Review
                </button>
              </div>
            )}

            {toImport.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {toImport.slice(0, 4).map(([key, name]) => (
                      <span key={key} className="flex rounded-[7px] ring-2 ring-white dark:ring-gray-900">
                        <BankLogo name={name} size={28} />
                      </span>
                    ))}
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    {plural(toImport.length, "statement")} to import
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportBank({})}
                  className={buttonClass("secondary", "md", "w-full")}
                >
                  <Upload className="h-4 w-4" />
                  Import statements
                </button>
              </div>
            ) : (
              off === 0 && (
                <p className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {reconciled === rows.length ? "Every account matches its statement." : "No statements waiting to import."}
                </p>
              )
            )}
          </div>
        </section>

        {unmatchedBanner}

        {/* Accounts */}
        <SegmentedControl
          mode="tabs"
          aria-label="Filter accounts by reconciliation"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: <>All{count(rows.length)}</> },
            { value: "todo", label: <>To reconcile{count(rows.length - reconciled)}</> },
            { value: "done", label: <>Reconciled{count(reconciled)}</> },
          ]}
        />

        <div className="space-y-6">
          {shown.length === 0 && (
            <p className="rounded-lg border border-gray-100 bg-white p-8 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400">
              {filter === "done" ? "No account is reconciled yet this month." : "Every account is reconciled."}
            </p>
          )}
          {groups.map((g) => (
            <div key={g.key} className="space-y-3">
              <div className="flex items-baseline justify-between gap-3 px-1">
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                  {g.label} <span className="ml-1 text-sm font-medium text-gray-400">{g.rows.length}</span>
                </h2>
                <span className="text-sm font-medium text-gray-500 tabular-nums dark:text-gray-400">
                  {formatCurrency(Math.round(g.total))}
                </span>
              </div>
          {g.rows.map(({ account, month: m, balance }) => {
            const status = STATUS[m.status];
            const canImport = statementBankOf(account);
            const open = expanded.has(account.id);
            const panelId = `account-${account.id}`;
            const goal = account.targetAmount && account.targetAmount > 0 ? account.targetAmount : 0;
            const knownBal = balance !== null ? Math.max(0, balance) : null;
            const sharePct = balance !== null && total > 0 ? Math.max(0, (balance / total) * 100) : 0;
            const goalPct = goal && knownBal !== null ? (knownBal / goal) * 100 : 0;
            const goalReached = goal > 0 && knownBal !== null && knownBal >= goal;
            return (
              <section
                key={account.id}
                aria-label={account.name}
                className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
              >
                {/* Collapsed row: account, share or goal, status, balance */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => toggle(account.id)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggle(account.id);
                    }
                  }}
                  className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto_1.25rem] items-center gap-x-3 gap-y-3 px-5 py-4 transition-colors hover:bg-gray-50/70 @2xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_9rem_minmax(0,9rem)_1.25rem] @2xl:gap-x-6 dark:hover:bg-gray-800/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <BankLogo name={account.bank} size={40} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-gray-900 dark:text-white">{account.name}</p>
                        {account.purpose === "emergency_fund" && (
                          <StatusBadge tone="info" size="sm">Emergency fund</StatusBadge>
                        )}
                        {isInvestmentAccount(account) && (
                          <StatusBadge tone="neutral" size="sm">Investment</StatusBadge>
                        )}
                      </div>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {account.bank} · {typeLabel(account.type)}
                      </p>
                    </div>
                  </div>

                  <div className="order-last col-span-3 min-w-0 @2xl:order-none @2xl:col-span-1">
                    {goal > 0 ? (
                      <>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-gray-500 dark:text-gray-400">Goal {formatCurrency(goal)}</span>
                          <span
                            className={`font-semibold tabular-nums ${
                              knownBal === null
                                ? "font-normal text-gray-400"
                                : goalReached
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-primary-600 dark:text-primary-400"
                            }`}
                          >
                            {knownBal === null ? "Balance unknown" : `${Math.round(goalPct)}%`}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                          <div
                            className={`h-full rounded-full ${goalReached ? "bg-emerald-500" : "bg-primary-500"}`}
                            style={{ width: `${Math.min(goalPct, 100)}%` }}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(sharePct, 100)}%`,
                              backgroundColor: shares.find((x) => x.key === account.id)?.color ?? "var(--series-other)",
                            }}
                          />
                        </div>
                        <span className="w-12 text-xs text-gray-500 tabular-nums dark:text-gray-400">
                          {balance === null ? "-" : `${sharePct.toFixed(1)}%`}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="hidden @2xl:block">
                    <StatusBadge tone={status.tone}>
                      {m.status === "reconciled" && <CheckCircle2 className="h-3 w-3" />}
                      {status.label}
                    </StatusBadge>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="font-bold text-gray-900 dark:text-white">{money(balance)}</p>
                    <div className="mt-0.5 @2xl:hidden">
                      <StatusBadge tone={status.tone} size="sm">
                        {m.status === "reconciled" && <CheckCircle2 className="h-3 w-3" />}
                        {status.label}
                      </StatusBadge>
                    </div>
                  </div>

                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
                  />
                </div>

                {/* Reconciliation for the selected month */}
                <Collapsible open={open} id={panelId}>
                <div className="border-t border-gray-100 p-5 dark:border-gray-800">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{monthLabel(month)}</span>
                      <StatusBadge tone={status.tone}>
                        {m.status === "reconciled" && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                        {status.label}
                      </StatusBadge>
                    </div>
                  </div>

                  {m.status === "no-anchor" ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {canImport
                        ? `Import a ${account.bank} e-statement to start this account's balance, or set a starting balance.`
                        : "No e-statement import for this provider yet. Set a starting balance to track it."}
                      {m.inCount + m.outCount > 0 &&
                        ` ${plural(m.inCount + m.outCount, "transaction")} this month (+${formatCurrency(m.moneyIn)} / −${formatCurrency(m.moneyOut)}).`}
                    </p>
                  ) : (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm @2xl:grid-cols-5">
                      <div>
                        <dt className="text-xs text-gray-500 dark:text-gray-400">Opening</dt>
                        <dd className="font-semibold tabular-nums text-gray-900 dark:text-white">{money(m.opening)}</dd>
                        <dd className="text-[11px] text-gray-400">
                          {m.openingFrom === "statement"
                            ? "From statement"
                            : m.openingFrom === "earlier-statement"
                              ? "Carried from last statement"
                              : "From starting balance"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-gray-500 dark:text-gray-400">Money in</dt>
                        <dd className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">+{formatCurrency(m.moneyIn)}</dd>
                        <dd className="text-[11px] text-gray-400">{plural(m.inCount, "transaction")}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-gray-500 dark:text-gray-400">Money out</dt>
                        <dd className="font-semibold tabular-nums text-gray-900 dark:text-white">−{formatCurrency(m.moneyOut)}</dd>
                        <dd className="text-[11px] text-gray-400">{plural(m.outCount, "transaction")}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-gray-500 dark:text-gray-400">Closing (from transactions)</dt>
                        <dd className="font-semibold tabular-nums text-gray-900 dark:text-white">{money(m.closing)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-gray-500 dark:text-gray-400">Closing (statement)</dt>
                        <dd className="font-semibold tabular-nums text-gray-900 dark:text-white">
                          {m.statement ? money(m.statement.closingBalance) : "-"}
                        </dd>
                        {m.status === "off" && m.difference !== null && (
                          <dd className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            {m.difference > 0 ? "Statement is higher by " : "Statement is lower by "}
                            {formatCurrency(Math.abs(Math.round(m.difference)))}
                          </dd>
                        )}
                      </div>
                    </dl>
                  )}
                  {m.status === "off" && (
                    <p className="mt-3 rounded-md bg-rose-50/70 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
                      Some money in or out this month isn't recorded, is filed under another bank, or was skipped as a
                      duplicate during import. Check {monthLabel(month)}'s {account.bank} transactions in Spending and Income.
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-gray-100 pt-4 dark:border-gray-800">
                    <p className="min-w-0 text-sm text-gray-500 dark:text-gray-400">
                      {m.status === "reconciled"
                        ? `${format(parseISO(`${month}-01`), "MMMM")} is reconciled for this account.`
                        : m.status === "off"
                          ? "Check for a missing or duplicated transaction."
                          : canImport
                            ? `Import your ${format(parseISO(`${month}-01`), "MMMM")} ${account.bank} e-statement to reconcile.`
                            : "Set a starting balance to track this account."}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDrawer({ account, mode: "view" })}
                        className={buttonClass("ghost", "sm", "px-3 text-xs")}
                      >
                        View details
                      </button>
                      {(m.status === "no-statement" || m.status === "no-anchor") && canImport ? (
                        <button
                          type="button"
                          onClick={() => setImportBank({ bank: canImport })}
                          className={buttonClass("secondary", "sm", "px-3 text-xs")}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Import {account.bank} statement
                        </button>
                      ) : (
                        (m.status === "off" || m.status === "reconciled") && (
                          <Link to={transactionsPath(account, m, bankNames)} className={buttonClass("secondary", "sm", "px-3 text-xs")}>
                            {m.status === "off" ? "Review transactions" : "View transactions"}
                          </Link>
                        )
                      )}
                    </div>
                  </div>
                </div>
                </Collapsible>
              </section>
            );
          })}
            </div>
          ))}
        </div>
      </div>

      {drawerEl}

      <MobileActionBar>
        <button
          type="button"
          onClick={() => setDrawer({ account: null })}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
        >
          <Plus className="h-5 w-5" />
          Add account
        </button>
      </MobileActionBar>
    </div>
  );
};
