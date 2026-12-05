import { useMemo, useState } from "react";
import { AlertCircle, Edit2, Plus, ShieldCheck, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useAccountsStore } from "../stores/useAccountsStore";
import { useProfileStore } from "../stores/useProfileStore";
import { Account, AccountPurpose, AccountType } from "../types/account";
import { formatCurrency } from "../utils/formatters";
import { BankLogo } from "../components/common/BankLogo";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { toast } from "../components/common/Toast";
import {
  ACCOUNT_PURPOSE_OPTIONS,
  ACCOUNT_TYPE_OPTIONS,
  AccountDrawer,
} from "../components/buckets/AccountDrawer";
import { AdjustBalanceDrawer } from "../components/buckets/AdjustBalanceDrawer";
import { EmptyState } from "../components/common/EmptyState";
import { FilterBar, MobileActionBar, PageHeader } from "../components/common/layout";
import { SearchInput } from "../components/common/form";
import { headerActionClass } from "../components/common/Button";
import { SegmentedControl } from "../components/common/SegmentedControl";

const PURPOSE_COLORS: Record<AccountPurpose, string> = {
  salary_savings: "#3069fe",
  emergency_fund: "#10b981",
  daily_spending: "#f59e0b",
  family_allocation: "#8b5cf6",
  freelance: "#06b6d4",
  investment: "#f43f5e",
};

const TYPE_LABEL: Record<AccountType, string> = Object.fromEntries(
  ACCOUNT_TYPE_OPTIONS.map((t) => [t.value, t.label]),
) as Record<AccountType, string>;

const PURPOSE_LABEL: Record<AccountPurpose, string> = Object.fromEntries(
  ACCOUNT_PURPOSE_OPTIONS.map((p) => [p.value, p.label]),
) as Record<AccountPurpose, string>;

export const BucketPortfolioPage = () => {
  const { accounts, addAccount, updateAccount, deleteAccount } =
    useAccountsStore();
  const { profile } = useProfileStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [activePurposeFilter, setActivePurposeFilter] =
    useState<AccountPurpose | null>(null);
  const [activeTypeFilter, setActiveTypeFilter] = useState<AccountType | "all">(
    "all",
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"view" | "edit">("edit");
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  // Adjusting replaces the account drawer (only one side panel at a time); when it was opened
  // from the account's detail view, closing it returns to that view.
  const [adjusting, setAdjusting] = useState<{ id: string; fromView: boolean } | null>(null);
  const adjustingAccount = adjusting ? accounts.find((a) => a.id === adjusting.id) ?? null : null;
  const startAdjust = (account: Account, fromView: boolean) => {
    setIsDrawerOpen(false);
    setAdjusting({ id: account.id, fromView });
  };
  const closeAdjust = () => {
    const back = adjusting?.fromView ? adjustingAccount : null;
    setAdjusting(null);
    if (back) openView(back);
  };

  const liveDrawerAccount = useMemo(
    () =>
      editingAccount
        ? accounts.find((a) => a.id === editingAccount.id) ?? editingAccount
        : null,
    [accounts, editingAccount],
  );

  const activeAccounts = useMemo(
    () => accounts.filter((acc) => acc.isActive),
    [accounts],
  );

  const totalBalance = useMemo(
    () => activeAccounts.reduce((sum, acc) => sum + acc.balance, 0),
    [activeAccounts],
  );

  const emergencyBalance = useMemo(
    () =>
      activeAccounts
        .filter((acc) => acc.purpose === "emergency_fund")
        .reduce((sum, acc) => sum + acc.balance, 0),
    [activeAccounts],
  );

  const primaryAccount = useMemo(
    () => accounts.find((acc) => acc.isSalaryAccount),
    [accounts],
  );

  const avgBalance =
    activeAccounts.length > 0 ? totalBalance / activeAccounts.length : 0;

  const runwayMonths = useMemo(() => {
    if (!profile || profile.monthlySalary === 0) return null;
    return totalBalance / profile.monthlySalary;
  }, [totalBalance, profile]);

  const purposeBreakdown = useMemo(() => {
    const map = new Map<AccountPurpose, number>();
    activeAccounts.forEach((acc) => {
      map.set(acc.purpose, (map.get(acc.purpose) || 0) + acc.balance);
    });
    return [...map.entries()]
      .map(([purpose, balance]) => ({
        purpose,
        label: PURPOSE_LABEL[purpose] ?? purpose,
        balance,
        percentage: totalBalance > 0 ? (balance / totalBalance) * 100 : 0,
        color: PURPOSE_COLORS[purpose] ?? "#64748b",
      }))
      .sort((a, b) => b.balance - a.balance);
  }, [activeAccounts, totalBalance]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts
      .filter((acc) => {
        const matchesSearch =
          !q ||
          acc.name.toLowerCase().includes(q) ||
          acc.bank.toLowerCase().includes(q) ||
          (PURPOSE_LABEL[acc.purpose] ?? "").toLowerCase().includes(q);
        const matchesPurpose = activePurposeFilter
          ? acc.purpose === activePurposeFilter
          : true;
        const matchesType =
          activeTypeFilter === "all" ? true : acc.type === activeTypeFilter;
        return matchesSearch && matchesPurpose && matchesType;
      })
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || b.balance - a.balance);
  }, [accounts, searchQuery, activePurposeFilter, activeTypeFilter]);

  const openAdd = () => {
    setDrawerMode("edit");
    setEditingAccount(null);
    setIsDrawerOpen(true);
  };

  const openView = (account: Account) => {
    setDrawerMode("view");
    setEditingAccount(account);
    setIsDrawerOpen(true);
  };

  const openEdit = (account: Account) => {
    setDrawerMode("edit");
    setEditingAccount(account);
    setIsDrawerOpen(true);
  };

  const handleSaveAccount = async (
    payload: Omit<Account, "id">,
    existingId?: string,
  ) => {
    if (existingId) {
      await updateAccount(existingId, payload);
    } else {
      await addAccount({
        id: `acc_${Date.now()}`,
        ...payload,
      });
    }
  };

  const handleDeleteAccount = async (account: Account) => {
    const ok = await confirmDialog({
      title: `Delete "${account.name}"?`,
      description:
        "This bucket will be permanently removed from your liquid assets. This action can't be undone.",
    });
    if (!ok) return;
    try {
      await deleteAccount(account.id);
      toast.success("Account deleted", account.name);
    } catch {
      toast.error("Couldn't delete account", "Please try again.");
    }
  };

  const handleAdjustConfirm = async (accountId: string, newBalance: number) => {
    await updateAccount(accountId, { balance: newBalance });
  };

  const hasFilters =
    searchQuery.trim() !== "" ||
    activePurposeFilter !== null ||
    activeTypeFilter !== "all";

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-8 @container">
        {/* Header */}
        <PageHeader
          title="Accounts"
          description="Manage your bank buckets, deposits, and e-wallets in one place."
          actions={
            <>
              <button
            type="button"
            onClick={openAdd}
            className={headerActionClass()}
          >
            <Plus className="h-4 w-4" />
            Add account
          </button>
            </>
          }
        />

        {/* Missing Primary Salary Alert */}
        {!primaryAccount && accounts.length > 0 && (
          <div
            role="status"
            className="flex flex-col items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center dark:border-amber-900/50 dark:bg-amber-950/30"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  No primary salary account designated
                </p>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                  Edit one of your buckets and mark it as your primary salary account to enable automatic monthly allocations.
                </p>
              </div>
            </div>
            {accounts[0] && (
              <button
                type="button"
                onClick={() => openEdit(accounts[0])}
                className="shrink-0 rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-gray-900 dark:text-amber-200"
              >
                Assign now
              </button>
            )}
          </div>
        )}

        {/* Summary Card: Net Liquidity + Purpose Distribution */}
        <section
          aria-label="Accounts summary"
          className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
        >
          {/* Left: Totals & Runway */}
          <div className="flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Total liquid assets
              </span>
              <span className="text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
                {formatCurrency(totalBalance)}
              </span>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {activeAccounts.length} active{" "}
                {activeAccounts.length === 1 ? "bucket" : "buckets"} · Avg{" "}
                <strong className="font-semibold text-gray-900 tabular-nums dark:text-white">
                  {formatCurrency(avgBalance)}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-md bg-gray-50 px-4 py-3 dark:bg-gray-800/60">
              <div>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {runwayMonths !== null ? "Salary runway" : "Emergency reserve"}
                </span>
                <p className="mt-0.5 text-base font-bold text-gray-900 tabular-nums dark:text-white">
                  {runwayMonths !== null
                    ? `${runwayMonths.toFixed(1)} months`
                    : formatCurrency(emergencyBalance)}
                </p>
              </div>
              <div>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Primary salary
                </span>
                {primaryAccount ? (
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white">
                    <BankLogo name={primaryAccount.bank} size={16} />
                    <span className="truncate">{primaryAccount.bank}</span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-sm font-medium text-amber-600 dark:text-amber-400">
                    Not assigned
                  </p>
                )}
              </div>
            </div>

            <p className="flex items-center gap-1.5 text-xs text-gray-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Balances are encrypted locally and synced via your private vault.
            </p>
          </div>

          {/* Right: Distribution by Purpose (Interactive filter) */}
          <div className="flex flex-col gap-3 border-t border-gray-100 pt-5 @3xl:border-l @3xl:border-t-0 @3xl:pl-8 @3xl:pt-0 dark:border-gray-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Distribution by purpose
              </span>
              {activePurposeFilter && (
                <button
                  type="button"
                  onClick={() => setActivePurposeFilter(null)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
                >
                  <X className="h-3 w-3" />
                  Clear filter
                </button>
              )}
            </div>

            {purposeBreakdown.length === 0 ? (
              <p className="py-6 text-sm text-gray-400">
                Add an account to see how your assets are allocated.
              </p>
            ) : (
              <>
                {totalBalance > 0 && (
                  <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    {purposeBreakdown.map((item) => (
                      <div
                        key={item.purpose}
                        style={{
                          backgroundColor: item.color,
                          width: `${item.percentage}%`,
                        }}
                        title={`${item.label}: ${formatCurrency(item.balance)}`}
                      />
                    ))}
                  </div>
                )}

                <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {purposeBreakdown.map((item) => {
                    const isSelected = activePurposeFilter === item.purpose;
                    return (
                      <li key={item.purpose}>
                        <button
                          type="button"
                          onClick={() =>
                            setActivePurposeFilter(
                              isSelected ? null : item.purpose,
                            )
                          }
                          className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                            isSelected
                              ? "bg-primary-50 ring-1 ring-inset ring-primary-200 dark:bg-primary-900/30 dark:ring-primary-800"
                              : "hover:bg-gray-50 dark:hover:bg-gray-800/60"
                          }`}
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-sm"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="min-w-0 flex-1 truncate font-medium text-gray-700 dark:text-gray-300">
                            {item.label}
                          </span>
                          <span className="shrink-0 font-semibold text-gray-900 tabular-nums dark:text-white">
                            {item.percentage.toFixed(0)}%
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </section>

        {/* Filter & Search Toolbar */}
        {accounts.length > 0 && (
          <FilterBar
            search={<SearchInput value={searchQuery} onChange={setSearchQuery} placeholder="Search bank or bucket…" aria-label="Search accounts" />}
          >
            <SegmentedControl
              aria-label="Account type"
              className="md:w-fit"
              value={activeTypeFilter}
              onChange={setActiveTypeFilter}
              options={[
                { value: "all" as const, label: `All (${accounts.length})` },
                ...ACCOUNT_TYPE_OPTIONS.filter((opt) => accounts.some((a) => a.type === opt.value)).map((opt) => ({
                  value: opt.value,
                  label: `${opt.label.replace(" account", "")} (${accounts.filter((a) => a.type === opt.value).length})`,
                })),
              ]}
            />
          </FilterBar>
        )}

        {/* Accounts List */}
        {filteredAccounts.length === 0 ? (
          <section className="rounded-lg border border-dashed border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <EmptyState
            title={hasFilters ? "No matching accounts" : "No liquid buckets yet"}
            description={hasFilters
                ? "Try clearing your search or filter selection to see all accounts."
                : "Add your bank accounts, time deposits, and e-wallets to track your cash position."}
            illustration={hasFilters ? "search" : "wallet"}
            action={
              <>
                <button
              type="button"
              onClick={() => {
                if (hasFilters) {
                  setSearchQuery("");
                  setActivePurposeFilter(null);
                  setActiveTypeFilter("all");
                } else {
                  openAdd();
                }
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary-500 px-4 text-sm font-semibold text-white hover:bg-primary-600"
            >
              {hasFilters ? (
                "Clear filters"
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add first account
                </>
              )}
            </button>
              </>
            }
          />
        </section>
        ) : (
          <section
            aria-label="Accounts list"
            className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-xs md:px-5 dark:border-gray-800 dark:bg-gray-800/40">
              <span className="font-semibold text-gray-700 dark:text-gray-300">
                Buckets
                {activePurposeFilter
                  ? ` · ${PURPOSE_LABEL[activePurposeFilter]}`
                  : ""}
              </span>
              <span className="text-gray-500">
                {filteredAccounts.length}{" "}
                {filteredAccounts.length === 1 ? "account" : "accounts"}
              </span>
            </div>

            <ul className="divide-y divide-gray-50 dark:divide-gray-800">
              {filteredAccounts.map((account) => {
                const sharePct =
                  account.isActive && totalBalance > 0
                    ? (account.balance / totalBalance) * 100
                    : 0;
                const hasTarget =
                  !!account.targetAmount && account.targetAmount > 0;
                const targetPct = hasTarget
                  ? (account.balance / account.targetAmount!) * 100
                  : 0;
                const targetReached =
                  hasTarget && account.balance >= account.targetAmount!;

                const isSelected = isDrawerOpen && liveDrawerAccount?.id === account.id;

                return (
                  <li
                    key={account.id}
                    onClick={() => openView(account)}
                    className={`flex cursor-pointer flex-col gap-3 px-4 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between md:px-5 ${
                      isSelected
                        ? "bg-primary-50/50 dark:bg-primary-900/15"
                        : "hover:bg-gray-50/60 dark:hover:bg-gray-800/40"
                    } ${!account.isActive ? "opacity-60" : ""}`}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <BankLogo name={account.bank} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                            {account.name}
                          </h3>
                          {account.isSalaryAccount && (
                            <span className="rounded bg-primary-50 px-1.5 py-0.5 text-[11px] font-semibold text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
                              Primary salary
                            </span>
                          )}
                          {!account.isActive && (
                            <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                              Inactive
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
                          {account.bank} · {TYPE_LABEL[account.type]} ·{" "}
                          {PURPOSE_LABEL[account.purpose]}
                        </p>

                        {hasTarget && (
                          <div className="mt-2 max-w-xs space-y-1">
                            <div className="flex items-center justify-between text-[11px] tabular-nums">
                              <span className="text-gray-500 dark:text-gray-400">
                                Goal {formatCurrency(account.targetAmount!)}
                              </span>
                              <span
                                className={`font-semibold ${
                                  targetReached
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-primary-600 dark:text-primary-400"
                                }`}
                              >
                                {Math.round(targetPct)}%
                              </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                              <div
                                className={`h-full rounded-full ${
                                  targetReached
                                    ? "bg-emerald-500"
                                    : "bg-primary-500"
                                }`}
                                style={{
                                  width: `${Math.min(targetPct, 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-left sm:text-right tabular-nums">
                        <p className="text-base font-bold text-gray-900 dark:text-white">
                          {formatCurrency(account.balance)}
                        </p>
                        {account.isActive && (
                          <p className="text-xs text-gray-400">
                            {sharePct.toFixed(1)}% of total
                          </p>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startAdjust(account, false);
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 text-xs font-semibold text-gray-700 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:border-primary-800 dark:hover:bg-primary-900/30 dark:hover:text-primary-300"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          Adjust
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(account)}
                          aria-label={`Edit ${account.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAccount(account)}
                          aria-label={`Delete ${account.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Mobile Sticky Action Bar */}
        <MobileActionBar>
          <button
            type="button"
            onClick={openAdd}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
          >
            <Plus className="h-5 w-5" />
            Add account
          </button>
        </MobileActionBar>
      </div>

      <AccountDrawer
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setEditingAccount(null);
        }}
        editingAccount={liveDrawerAccount}
        mode={drawerMode}
        totalBalance={totalBalance}
        onSave={handleSaveAccount}
        onDelete={(account) => deleteAccount(account.id)}
        onAdjust={(account) => startAdjust(account, true)}
      />

      <AdjustBalanceDrawer
        account={adjustingAccount}
        onClose={closeAdjust}
        onConfirm={handleAdjustConfirm}
      />
    </div>
  );
};
