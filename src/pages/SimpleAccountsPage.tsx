import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { AlertCircle, CheckCircle2, FileText, Plus } from "lucide-react";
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
import { MonthSelector } from "../components/common/MonthSelector";
import { EmptyState, emptyPrimaryBtn } from "../components/common/EmptyState";
import { MobileActionBar, PageHeader } from "../components/common/layout";
import { StatusBadge } from "../components/common/StatusBadge";
import { headerActionClass } from "../components/common/Button";
import { RowActions } from "../components/common/RowActions";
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

const typeLabel = (t: string) => ACCOUNT_TYPE_OPTIONS.find((o) => o.value === t)?.label ?? t;
const monthLabel = (m: string) => format(parseISO(`${m}-01`), "MMMM yyyy");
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
  const [importBank, setImportBank] = useState<StatementBank | null>(null);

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
  const off = rows.filter((r) => r.month.status === "off").length;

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
      <StatementImportModal isOpen={importBank !== null} bank={importBank ?? undefined} onClose={() => setImportBank(null)} />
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
          className="grid grid-cols-1 gap-5 rounded-lg border border-gray-100 bg-white p-5 @2xl:grid-cols-[1fr_auto] @2xl:items-end dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex items-start gap-3.5">
            <LiquidAssetsArt size={52} />
            <div className="min-w-0 flex-1">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Total balance today</span>
              <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
                {formatCurrency(Math.round(total))}
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {known.length === rows.length
                  ? `Across ${plural(rows.length, "account")}`
                  : `${known.length} of ${rows.length} accounts. The rest need a statement or a starting balance`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <StatusBadge tone={reconciled === rows.length ? "success" : "neutral"}>
              {reconciled} of {rows.length} reconciled · {monthLabel(month)}
            </StatusBadge>
            {off > 0 && <StatusBadge tone="danger">{plural(off, "account")} off</StatusBadge>}
          </div>
        </section>

        {unmatchedBanner}

        {/* Accounts */}
        <div className="space-y-3">
          {rows.map(({ account, month: m, balance }) => {
            const status = STATUS[m.status];
            const canImport = statementBankOf(account);
            return (
              <section
                key={account.id}
                aria-label={account.name}
                className="rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
              >
                {/* Account + balance today */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setDrawer({ account, mode: "view" })}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setDrawer({ account, mode: "view" });
                    }
                  }}
                  className="group -m-2 flex cursor-pointer flex-wrap items-start justify-between gap-3 rounded-md p-2 transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <BankLogo name={account.bank} size={36} />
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
                  <div className="flex items-start gap-3">
                    <div className="text-right tabular-nums">
                      <p className="text-xl font-bold text-gray-900 dark:text-white">{money(balance)}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {balance === null
                          ? "Balance unknown"
                          : total > 0
                            ? `${((balance / total) * 100).toFixed(1)}% of total`
                            : "Today"}
                      </p>
                    </div>
                    <RowActions
                      onEdit={() => setDrawer({ account, mode: "edit" })}
                      editLabel={`Edit ${account.name}`}
                    />
                  </div>
                </div>

                {account.targetAmount && account.targetAmount > 0 && (() => {
                  const goal = account.targetAmount!;
                  const knownBal = balance !== null ? Math.max(0, balance) : null;
                  const pct = knownBal !== null ? (knownBal / goal) * 100 : 0;
                  const reached = knownBal !== null && knownBal >= goal;
                  return (
                    <div className="mt-4 border-t border-gray-100 pt-3 dark:border-gray-800">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-gray-500 dark:text-gray-400">
                          Goal{" "}
                          <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">
                            {formatCurrency(goal)}
                          </strong>
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${
                            knownBal === null
                              ? "text-gray-400 font-normal"
                              : reached
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-primary-600 dark:text-primary-400"
                          }`}
                        >
                          {knownBal === null
                            ? "Balance unknown"
                            : reached
                              ? `${Math.round(pct)}% · Reached`
                              : `${Math.round(pct)}% · ${formatCurrency(Math.round(goal - knownBal))} left`}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                        <div
                          className={`h-full rounded-full ${
                            reached ? "bg-emerald-500" : "bg-primary-500"
                          }`}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Reconciliation for the selected month */}
                <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{monthLabel(month)}</span>
                      <StatusBadge tone={status.tone}>
                        {m.status === "reconciled" && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                        {status.label}
                      </StatusBadge>
                    </div>
                    {m.status !== "reconciled" && m.status !== "off" && canImport && (
                      <button
                        type="button"
                        onClick={() => setImportBank(canImport)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-primary-600 hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-900/30"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Import {account.bank} statement
                      </button>
                    )}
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
                </div>
              </section>
            );
          })}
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
