import { useEffect, useState } from "react";
import { Check, Edit2, SlidersHorizontal, Trash2 } from "lucide-react";
import { Account, AccountPurpose, AccountType } from "../../types/account";
import { Select } from "../common/Select";
import { BankLogo } from "../common/BankLogo";
import { confirmDialog } from "../common/ConfirmDialog";
import { toast } from "../common/Toast";
import { formatCurrency } from "../../utils/formatters";
import { Drawer } from "../common/Drawer";
import { DetailList } from "../common/layout";
import { MoneyInput, errorClass, inputClass, labelClass } from "../common/form";
import { Button, buttonClass } from "../common/Button";
import { useSubmitting } from "../../hooks/useSubmitting";

export const ACCOUNT_TYPE_OPTIONS: { value: AccountType; label: string }[] = [
  { value: "savings", label: "Savings account" },
  { value: "checking", label: "Checking account" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "deposit", label: "Time deposit" },
  { value: "investment", label: "Investment account" },
];

export const ACCOUNT_PURPOSE_OPTIONS: {
  value: AccountPurpose;
  label: string;
}[] = [
  { value: "salary_savings", label: "Salary & savings" },
  { value: "daily_spending", label: "Daily spending" },
  { value: "family_allocation", label: "Family allocation" },
  { value: "freelance", label: "Freelance income" },
  { value: "emergency_fund", label: "Emergency fund" },
  { value: "investment", label: "Investment capital" },
];

const TYPE_LABEL: Record<AccountType, string> = Object.fromEntries(
  ACCOUNT_TYPE_OPTIONS.map((t) => [t.value, t.label]),
) as Record<AccountType, string>;

const PURPOSE_LABEL: Record<AccountPurpose, string> = Object.fromEntries(
  ACCOUNT_PURPOSE_OPTIONS.map((p) => [p.value, p.label]),
) as Record<AccountPurpose, string>;

const QUICK_BANKS = [
  "BCA",
  "Mandiri",
  "Jago",
  "BRI",
  "SeaBank",
  "Blu",
  "Permata",
  "OVO",
  "GoPay",
  "DANA",
  "ShopeePay",
];

interface AccountDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  editingAccount: Account | null;
  mode?: "view" | "edit";
  totalBalance?: number;
  onSave: (payload: Omit<Account, "id">, existingId?: string) => Promise<void>;
  onDelete?: (account: Account) => Promise<void>;
  onAdjust?: (account: Account) => void;
}

export const AccountDrawer = ({
  isOpen,
  onClose,
  editingAccount,
  mode = "edit",
  totalBalance = 0,
  onSave,
  onDelete,
  onAdjust,
}: AccountDrawerProps) => {
  const [isViewing, setIsViewing] = useState(false);
  const [name, setName] = useState("");
  const [bank, setBank] = useState("");
  const [type, setType] = useState<AccountType>("savings");
  const [purpose, setPurpose] = useState<AccountPurpose>("salary_savings");
  const [balance, setBalance] = useState(0);
  const [targetAmount, setTargetAmount] = useState(0);
  const [isSalaryAccount, setIsSalaryAccount] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const resetFormFromAccount = (account: Account | null) => {
    setErrors({});
    if (account) {
      setName(account.name);
      setBank(account.bank);
      setType(account.type);
      setPurpose(account.purpose);
      setBalance(account.balance);
      setTargetAmount(account.targetAmount || 0);
      setIsSalaryAccount(!!account.isSalaryAccount);
      setIsActive(account.isActive);
    } else {
      setName("");
      setBank("");
      setType("savings");
      setPurpose("salary_savings");
      setBalance(0);
      setTargetAmount(0);
      setIsSalaryAccount(false);
      setIsActive(true);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      return;
    }

    setIsViewing(mode === "view" && !!editingAccount);
    resetFormFromAccount(editingAccount);
  }, [isOpen, mode, editingAccount]);

  const cameFromView = mode === "view" && !!editingAccount && !isViewing;
  const handleCancel = () => {
    if (cameFromView) {
      resetFormFromAccount(editingAccount);
      setIsViewing(true);
    } else {
      onClose();
    }
  };

  const { busy, submit } = useSubmitting();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = "Account name is required";
    if (!bank.trim()) nextErrors.bank = "Bank or provider is required";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      await onSave(
        {
          name: name.trim(),
          bank: bank.trim(),
          type,
          purpose,
          balance,
          targetAmount: targetAmount > 0 ? targetAmount : undefined,
          isSalaryAccount,
          isActive,
        },
        editingAccount?.id,
      );
      toast.success(
        editingAccount ? "Account updated" : "Account created",
        `${bank.trim()} · ${name.trim()}`,
      );
      onClose();
    } catch {
      toast.error("Couldn't save account", "Please try again.");
    }
  };

  const title = isViewing
    ? "Bucket details"
    : editingAccount
      ? "Edit account"
      : "Add account";

  const details = editingAccount && (() => {
    const acc = editingAccount;
    const sharePct =
      acc.isActive && totalBalance > 0
        ? (acc.balance / totalBalance) * 100
        : 0;
    const hasTarget = !!acc.targetAmount && acc.targetAmount > 0;
    const targetPct = hasTarget
      ? (acc.balance / acc.targetAmount!) * 100
      : 0;
    const targetReached = hasTarget && acc.balance >= acc.targetAmount!;

    const rows: [string, React.ReactNode][] = [
      [
        "Bank / provider",
        <span key="bank" className="inline-flex items-center gap-2">
          <BankLogo name={acc.bank} size={18} />
          {acc.bank}
        </span>,
      ],
      ["Account type", TYPE_LABEL[acc.type] ?? acc.type],
      ["Purpose", PURPOSE_LABEL[acc.purpose] ?? acc.purpose],
      [
        "Status",
        acc.isActive ? (
          <span className="text-emerald-600 dark:text-emerald-400">
            Active · included in total
          </span>
        ) : (
          <span className="text-gray-400">Inactive · excluded</span>
        ),
      ],
      [
        "Primary salary",
        acc.isSalaryAccount ? (
          <span className="font-semibold text-primary-600 dark:text-primary-400">
            Yes · budget source
          </span>
        ) : (
          "No"
        ),
      ],
    ];

    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3.5">
          <BankLogo name={acc.bank} size={48} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-base font-semibold text-gray-900 dark:text-white">
                {acc.name}
              </p>
              {acc.isSalaryAccount && (
                <span className="rounded bg-primary-50 px-1.5 py-0.5 text-[11px] font-semibold text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
                  Primary salary
                </span>
              )}
              {!acc.isActive && (
                <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                  Inactive
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {acc.bank} · {PURPOSE_LABEL[acc.purpose] ?? acc.purpose}
            </p>
          </div>
        </div>

        <div>
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
            Current balance
          </span>
          <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
            {formatCurrency(acc.balance)}
          </p>
          {acc.isActive && totalBalance > 0 && (
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {sharePct.toFixed(1)}% of total liquid assets
            </p>
          )}
        </div>

        {hasTarget && (
          <div className="rounded-lg border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-gray-500 dark:text-gray-400">
                Target goal
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  targetReached
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-primary-600 dark:text-primary-400"
                }`}
              >
                {Math.round(targetPct)}% reached
              </span>
            </div>
            <p className="mt-1 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
              {formatCurrency(acc.targetAmount!)}
            </p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
              <div
                className={`h-full rounded-full ${
                  targetReached ? "bg-emerald-500" : "bg-primary-500"
                }`}
                style={{ width: `${Math.min(targetPct, 100)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              {targetReached
                ? "Target reached"
                : `${formatCurrency(acc.targetAmount! - acc.balance)} remaining`}
            </p>
          </div>
        )}

        <DetailList rows={rows} />
      </div>
    );
  })();

  const form = (
    <form
      id="account-drawer-form"
      onSubmit={submit(handleSubmit)}
      className="flex flex-col gap-4"
    >
      {/* Balance */}
      <div>
        <label htmlFor="acc-balance" className={labelClass}>
          Current balance
        </label>
        <MoneyInput id="acc-balance" value={balance} onChange={setBalance} size="lg" />
      </div>

      {/* Account name */}
      <div>
        <label htmlFor="acc-name" className={labelClass}>
          Account / bucket name
        </label>
        <input
          id="acc-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          placeholder="e.g. Main Salary, Emergency Deposit"
        />
        {errors.name && <p className={errorClass}>{errors.name}</p>}
      </div>

      {/* Bank / provider */}
      <div>
        <label htmlFor="acc-bank" className={labelClass}>
          Bank or e-wallet provider
        </label>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {QUICK_BANKS.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBank(b)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                bank.toLowerCase() === b.toLowerCase()
                  ? "bg-primary-500 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
              }`}
            >
              <BankLogo name={b} size={14} />
              {b}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2.5">
          {bank.trim() && <BankLogo name={bank} size={28} />}
          <input
            id="acc-bank"
            type="text"
            value={bank}
            onChange={(e) => setBank(e.target.value)}
            className={inputClass}
            placeholder="e.g. BCA, Mandiri, Jago, OVO"
          />
        </div>
        {errors.bank && <p className={errorClass}>{errors.bank}</p>}
      </div>

      {/* Type & Purpose */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="acc-type" className={labelClass}>
            Account type
          </label>
          <Select
            id="acc-type"
            value={type}
            onChange={(val) => setType(val as AccountType)}
            options={ACCOUNT_TYPE_OPTIONS}
            searchable={false}
          />
        </div>
        <div>
          <label htmlFor="acc-purpose" className={labelClass}>
            Purpose
          </label>
          <Select
            id="acc-purpose"
            value={purpose}
            onChange={(val) => setPurpose(val as AccountPurpose)}
            options={ACCOUNT_PURPOSE_OPTIONS}
            searchable={false}
          />
        </div>
      </div>

      {/* Target Goal */}
      <div>
        <label htmlFor="acc-target" className={labelClass}>
          Target goal (optional)
        </label>
        <MoneyInput id="acc-target" value={targetAmount} onChange={setTargetAmount} />
      </div>

      {/* Primary Salary Toggle */}
      <button
        type="button"
        role="switch"
        aria-checked={isSalaryAccount}
        onClick={() => setIsSalaryAccount((v) => !v)}
        className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
          isSalaryAccount
            ? "border-primary-200 bg-primary-50/70 dark:border-primary-800 dark:bg-primary-950/30"
            : "border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:hover:bg-gray-800/60"
        }`}
      >
        <span
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
            isSalaryAccount
              ? "border-primary-500 bg-primary-500 text-white"
              : "border-gray-300 bg-white dark:border-gray-700 dark:bg-gray-800"
          }`}
        >
          {isSalaryAccount && <Check className="h-3.5 w-3.5" />}
        </span>
        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-white">
            Primary salary account
          </p>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Used as the source account for monthly budget allocations.
          </p>
        </div>
      </button>

      {editingAccount && (
        <button
          type="button"
          role="switch"
          aria-checked={isActive}
          onClick={() => setIsActive((v) => !v)}
          className="flex items-center justify-between rounded-lg border border-gray-200 px-3.5 py-2.5 text-left text-sm dark:border-gray-800"
        >
          <div>
            <p className="font-medium text-gray-900 dark:text-white">
              Include in total liquid assets
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Inactive buckets are excluded from totals.
            </p>
          </div>
          <span
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
              isActive ? "bg-primary-500" : "bg-gray-200 dark:bg-gray-700"
            }`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${
                isActive ? "left-[18px]" : "left-0.5"
              }`}
            />
          </span>
        </button>
      )}
    </form>
  );

  const editActions = (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={handleCancel}
        className={buttonClass("secondary", "lg", "flex-1")}
      >
        {cameFromView ? "Back" : "Cancel"}
      </button>
      <Button
        type="submit"
        form="account-drawer-form"
        loading={busy}
        className="flex-[2]"
      >
        {editingAccount ? "Save changes" : "Create account"}
      </Button>
    </div>
  );

  const viewActions = (
    <div className="flex gap-2">
      {onDelete && editingAccount && (
        <button
          type="button"
          onClick={async () => {
            const ok = await confirmDialog({
              title: `Delete "${editingAccount.name}"?`,
              description:
                "This bucket will be permanently removed from your liquid assets. This action can't be undone.",
            });
            if (!ok) return;
            try {
              await onDelete(editingAccount);
              toast.success("Account deleted", editingAccount.name);
              onClose();
            } catch {
              toast.error("Couldn't delete account", "Please try again.");
            }
          }}
          aria-label="Delete"
          className={buttonClass("danger-icon", "lg", "shrink-0")}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
      {onAdjust && editingAccount && (
        <button
          type="button"
          onClick={() => onAdjust(editingAccount)}
          className={buttonClass("secondary", "lg", "flex-1")}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Adjust
        </button>
      )}
      <button
        type="button"
        onClick={() => setIsViewing(false)}
        className={buttonClass("primary", "lg", "flex-1")}
      >
        <Edit2 className="h-4 w-4" />
        Edit account
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      footer={isViewing ? <div key="view">{viewActions}</div> : <div key="edit">{editActions}</div>}
    >
      {isViewing ? details : form}
    </Drawer>
  );
};
