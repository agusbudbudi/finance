import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { CheckCircle2, Edit2, Info, Trash2 } from "lucide-react";
import type { Account, AccountPurpose, AccountType } from "../../types/account";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { useStatementStore } from "../../stores/useStatementStore";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { accountMonth, currentBalance, type AccountMonth } from "../../utils/accountBalance";
import { isInvestmentAccount } from "../../utils/simpleInvestment";
import { formatCurrency } from "../../utils/formatters";
import { Drawer } from "../common/Drawer";
import { Modal } from "../common/Modal";
import { Select } from "../common/Select";
import { MonthSelector } from "../common/MonthSelector";
import { DetailList } from "../common/layout";
import { StatusBadge } from "../common/StatusBadge";
import { MoneyInput, errorClass, inputClass, labelClass } from "../common/form";
import { Button, buttonClass } from "../common/Button";
import { BankLogo } from "../common/BankLogo";
import { CategoryIllustration } from "./CategoryIllustration";

export type AccountPayload = Omit<Account, "id">;

type SimplePurpose = "general" | "emergency_fund" | "investment";

interface OptionMeta<T extends string> {
  value: T;
  label: string;
  description: string;
}

const TYPE_META: OptionMeta<AccountType>[] = [
  {
    value: "savings",
    label: "Savings account",
    description:
      "Regular bank savings account (e.g. Jago, BCA, SeaBank, Blu). Supports monthly e-statement import or manual starting balance.",
  },
  {
    value: "checking",
    label: "Checking account",
    description:
      "Transactional or giro account used primarily for everyday payments, bill settlements, and outgoing transfers.",
  },
  {
    value: "ewallet",
    label: "E-Wallet",
    description:
      "Digital wallet or cash balance (e.g. OVO, GoPay, Dana, ShopeePay). Usually uses a starting balance anchor instead of e-statements.",
  },
  {
    value: "deposit",
    label: "Time deposit",
    description:
      "Fixed-term deposit or locked savings pocket kept separate from daily spending for higher interest.",
  },
  {
    value: "investment",
    label: "Investment account",
    description:
      "Brokerage, RDN (e.g. Permata RDN), or investment wallet where funds sit for buying assets.",
  },
];

const PURPOSE_META: OptionMeta<SimplePurpose>[] = [
  {
    value: "general",
    label: "General / Spending",
    description:
      "Standard account for income, bills, and day-to-day transactions. Counted in Total liquid assets on Summary.",
  },
  {
    value: "emergency_fund",
    label: "Emergency fund",
    description:
      "Safety-net reserve. Included in the Emergency fund balance and runway months calculation on Summary Over time.",
  },
  {
    value: "investment",
    label: "Investment",
    description:
      "Dedicated portfolio capital. Shown on the Investments page (balance, transfers in, returns) and in Wealth & investments on Summary.",
  },
];

const TYPE_SELECT_OPTIONS = TYPE_META.map((o) => ({
  value: o.value,
  label: o.label,
  icon: <CategoryIllustration category={o.value} type="account_type" size={22} />,
}));

const SIMPLE_PURPOSE_OPTIONS = PURPOSE_META.map((o) => ({
  value: o.value,
  label: o.label,
  icon: <CategoryIllustration category={o.value} type="account_purpose" size={22} />,
}));

const toSimplePurpose = (account?: Account | null): SimplePurpose => {
  if (!account) return "general";
  if (account.purpose === "emergency_fund") return "emergency_fund";
  if (isInvestmentAccount(account)) return "investment";
  return "general";
};

const TYPE_BY_VALUE = Object.fromEntries(TYPE_META.map((o) => [o.value, o])) as Record<
  AccountType,
  OptionMeta<AccountType>
>;

const PURPOSE_BY_VALUE = Object.fromEntries(PURPOSE_META.map((o) => [o.value, o])) as Record<
  SimplePurpose,
  OptionMeta<SimplePurpose>
>;

const RECONCILE_STATUS: Record<
  AccountMonth["status"],
  { tone: "success" | "danger" | "neutral" | "warning"; label: string }
> = {
  reconciled: { tone: "success", label: "Reconciled" },
  off: { tone: "danger", label: "Doesn't match" },
  "no-statement": { tone: "neutral", label: "No statement" },
  "no-anchor": { tone: "warning", label: "No starting point" },
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Account being viewed/edited; null to add one. */
  account: Account | null;
  /** View shows read-only account details with an Edit toggle; edit shows the form. */
  mode?: "view" | "edit";
  onModeChange?: (mode: "view" | "edit") => void;
  /** Month (YYYY-MM) for reconciliation preview in view mode. Defaults to current month. */
  month?: string;
  /** New account only: start from this bank name (e.g. one found in transactions). */
  prefillBank?: string;
  /** Bank names to offer: the Simple mode config's banks plus names found in transactions. */
  bankSuggestions?: string[];
  onSave?: (payload: AccountPayload, id?: string) => Promise<void>;
  onDelete?: (account: Account) => void;
}

/**
 * View / add / edit an account for Simple mode. No balance field: balances come from e-statements
 * and transactions. Only accounts without statements (cash, e-wallets) need a starting balance.
 */
export const SimpleAccountDrawer = ({
  isOpen,
  onClose,
  account,
  mode = "edit",
  onModeChange,
  month,
  prefillBank,
  bankSuggestions = [],
  onSave,
  onDelete,
}: Props) => {
  const accounts = useAccountsStore((s) => s.accounts);
  const statements = useStatementStore((s) => s.statements);
  const transactions = useSimpleTransactionStore((s) => s.transactions);

  const [internalMode, setInternalMode] = useState<"view" | "edit">(mode);
  useEffect(() => {
    setInternalMode(account ? mode : "edit");
  }, [mode, account, isOpen]);

  const activeMode = account ? (onModeChange ? mode : internalMode) : "edit";
  const isViewing = activeMode === "view" && !!account;
  const switchMode = (next: "view" | "edit") => {
    if (onModeChange) onModeChange(next);
    else setInternalMode(next);
  };

  const liveAccount = useMemo(
    () => (account ? accounts.find((a) => a.id === account.id) ?? account : null),
    [accounts, account],
  );

  const viewMonth = month || format(new Date(), "yyyy-MM");

  const viewData = useMemo(() => {
    if (!isViewing || !liveAccount) return null;
    const balance = currentBalance(liveAccount, accounts, transactions, statements);
    const totalLiquid = accounts.reduce((sum, a) => {
      const b = currentBalance(a, accounts, transactions, statements);
      return sum + (b ?? 0);
    }, 0);
    const m = accountMonth(liveAccount, viewMonth, accounts, transactions, statements);
    return { balance, totalLiquid, month: m };
  }, [isViewing, liveAccount, accounts, transactions, statements, viewMonth]);

  const [name, setName] = useState("");
  const [bank, setBank] = useState("");
  const [type, setType] = useState<AccountType>("savings");
  const [simplePurpose, setSimplePurpose] = useState<SimplePurpose>("general");
  const [targetAmount, setTargetAmount] = useState(0);
  const [hasStarting, setHasStarting] = useState(false);
  const [startingBalance, setStartingBalance] = useState(0);
  const [startingMonth, setStartingMonth] = useState(format(new Date(), "yyyy-MM"));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [guide, setGuide] = useState<"type" | "purpose" | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setGuide(null);
      return;
    }
    setErrors({});
    setName(liveAccount?.name ?? prefillBank ?? "");
    setBank(liveAccount?.bank ?? prefillBank ?? "");
    setType(liveAccount?.type ?? "savings");
    setSimplePurpose(toSimplePurpose(liveAccount));
    setTargetAmount(liveAccount?.targetAmount ?? 0);
    setHasStarting(!!liveAccount?.startingMonth);
    setStartingBalance(liveAccount?.startingBalance ?? 0);
    setStartingMonth(liveAccount?.startingMonth ?? format(new Date(), "yyyy-MM"));
  }, [isOpen, liveAccount, prefillBank, activeMode]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSave) return;
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Account name is required";
    if (!bank.trim()) next.bank = "Bank or provider is required";
    if (Object.keys(next).length) return setErrors(next);
    setSaving(true);
    try {
      const preservedGeneralPurpose: AccountPurpose =
        liveAccount?.purpose &&
        liveAccount.purpose !== "emergency_fund" &&
        liveAccount.purpose !== "investment"
          ? liveAccount.purpose
          : "daily_spending";
      const nextPurpose: AccountPurpose =
        simplePurpose === "emergency_fund"
          ? "emergency_fund"
          : simplePurpose === "investment"
            ? "investment"
            : preservedGeneralPurpose;

      await onSave(
        {
          name: name.trim(),
          bank: bank.trim(),
          type,
          purpose: nextPurpose,
          balance: liveAccount?.balance ?? 0,
          isActive: liveAccount?.isActive ?? true,
          isSalaryAccount: liveAccount?.isSalaryAccount,
          targetAmount: targetAmount > 0 ? targetAmount : undefined,
          startingBalance: hasStarting ? startingBalance : undefined,
          startingMonth: hasStarting ? startingMonth : undefined,
        },
        liveAccount?.id,
      );
      if (liveAccount && onModeChange) switchMode("view");
      else onClose();
    } finally {
      setSaving(false);
    }
  };

  const title = isViewing
    ? "Account details"
    : liveAccount
      ? "Edit account"
      : "Add account";

  const detailsBody = isViewing && liveAccount && viewData && (() => {
    const sharePct =
      viewData.balance !== null && viewData.totalLiquid > 0
        ? (viewData.balance / viewData.totalLiquid) * 100
        : null;
    const status = RECONCILE_STATUS[viewData.month.status];
    const typeMeta = TYPE_BY_VALUE[liveAccount.type];
    const simplePurposeKey = toSimplePurpose(liveAccount);
    const purposeMeta = PURPOSE_BY_VALUE[simplePurposeKey];
    const detailRows: [string, React.ReactNode][] = [
      [
        "Bank / provider",
        <span key="bank" className="inline-flex items-center gap-2">
          <BankLogo name={liveAccount.bank} size={18} />
          {liveAccount.bank}
        </span>,
      ],
      [
        "Account type",
        <span key="type" className="inline-flex items-center gap-2">
          <CategoryIllustration category={liveAccount.type} type="account_type" size={20} />
          {typeMeta?.label ?? liveAccount.type}
        </span>,
      ],
      [
        "Purpose",
        <span key="purpose" className="inline-flex items-center gap-2">
          <CategoryIllustration category={simplePurposeKey} type="account_purpose" size={20} />
          {purposeMeta.label}
        </span>,
      ],
      [
        "Starting anchor",
        liveAccount.startingMonth
          ? `${formatCurrency(liveAccount.startingBalance ?? 0)} · ${format(parseISO(`${liveAccount.startingMonth}-01`), "MMM yyyy")}`
          : "Derived from statements",
      ],
    ];

    return (
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3.5">
          <BankLogo name={liveAccount.bank} size={44} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-base font-semibold text-gray-900 dark:text-white">
                {liveAccount.name}
              </p>
              {liveAccount.purpose === "emergency_fund" && (
                <StatusBadge tone="info" size="sm">Emergency fund</StatusBadge>
              )}
              {isInvestmentAccount(liveAccount) && (
                <StatusBadge tone="neutral" size="sm">Investment</StatusBadge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {liveAccount.bank} · {typeMeta?.label ?? liveAccount.type}
            </p>
          </div>
        </div>

        <div>
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
            Current balance
          </span>
          <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
            {viewData.balance === null ? "-" : formatCurrency(Math.round(viewData.balance))}
          </p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {viewData.balance === null
              ? "Import an e-statement or set a starting balance to track balance."
              : sharePct !== null
                ? `${sharePct.toFixed(1)}% of total liquid assets`
                : "Calculated from anchor and transactions"}
          </p>
        </div>

        {liveAccount.targetAmount && liveAccount.targetAmount > 0 && (() => {
          const goal = liveAccount.targetAmount!;
          const knownBal = viewData.balance !== null ? Math.max(0, viewData.balance) : null;
          const targetPct = knownBal !== null ? (knownBal / goal) * 100 : 0;
          const targetReached = knownBal !== null && knownBal >= goal;
          return (
            <div className="rounded-lg border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-gray-500 dark:text-gray-400">
                  Target goal
                </span>
                {knownBal !== null ? (
                  <span
                    className={`font-semibold tabular-nums ${
                      targetReached
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-primary-600 dark:text-primary-400"
                    }`}
                  >
                    {Math.round(targetPct)}% reached
                  </span>
                ) : (
                  <span className="text-gray-400">Balance unknown</span>
                )}
              </div>
              <p className="mt-1 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                {formatCurrency(goal)}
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
                {knownBal === null
                  ? "Import a statement or set a starting balance to track progress."
                  : targetReached
                    ? "Target reached"
                    : `${formatCurrency(Math.round(goal - knownBal))} remaining`}
              </p>
            </div>
          );
        })()}

        <div className="rounded-lg border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              {format(parseISO(`${viewMonth}-01`), "MMMM yyyy")}
            </span>
            <StatusBadge tone={status.tone} size="sm">
              {viewData.month.status === "reconciled" && (
                <CheckCircle2 className="mr-1 inline h-3 w-3" />
              )}
              {status.label}
            </StatusBadge>
          </div>

          {viewData.month.status === "no-anchor" ? (
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              No balance anchor yet for this month.
            </p>
          ) : (
            <dl className="mt-3 grid grid-cols-3 gap-3 text-xs tabular-nums">
              <div>
                <dt className="text-gray-400">Opening</dt>
                <dd className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                  {viewData.month.opening === null
                    ? "-"
                    : formatCurrency(Math.round(viewData.month.opening))}
                </dd>
              </div>
              <div>
                <dt className="text-gray-400">Money in</dt>
                <dd className="mt-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                  +{formatCurrency(Math.round(viewData.month.moneyIn))}
                </dd>
              </div>
              <div>
                <dt className="text-gray-400">Money out</dt>
                <dd className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                  −{formatCurrency(Math.round(viewData.month.moneyOut))}
                </dd>
              </div>
            </dl>
          )}
        </div>

        <DetailList rows={detailRows} />
      </div>
    );
  })();

  return (
    <>
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      closeOnEscape={guide === null}
      footer={
        isViewing ? (
          <div className="flex gap-2">
            {liveAccount && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(liveAccount)}
                aria-label="Delete account"
                title="Delete account"
                className={buttonClass("danger-icon", "lg", "shrink-0")}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button type="button" onClick={onClose} className={buttonClass("secondary", "lg", "flex-1")}>
              Close
            </button>
            {onSave && (
              <button
                type="button"
                onClick={() => switchMode("edit")}
                className={buttonClass("primary", "lg", "flex-[2]")}
              >
                <Edit2 className="h-4 w-4" />
                Edit account
              </button>
            )}
          </div>
        ) : (
          <div className="flex gap-2">
            {liveAccount && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(liveAccount)}
                aria-label="Delete account"
                title="Delete account"
                className={buttonClass("danger-icon", "lg", "shrink-0")}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => (liveAccount && mode === "view" ? switchMode("view") : onClose())}
              className={buttonClass("secondary", "lg", "flex-1")}
            >
              Cancel
            </button>
            <Button type="submit" form="simple-account-form" loading={saving} className="flex-[2]">
              {liveAccount ? "Save account" : "Add account"}
            </Button>
          </div>
        )
      }
    >
      {isViewing ? (
        detailsBody
      ) : (
      <form id="simple-account-form" onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="sa-bank" className={labelClass}>Bank or provider</label>
          <Select
            id="sa-bank"
            value={bank}
            onChange={(v) => {
              // Keep the name in step while it still just repeats the bank.
              if (name === bank) setName(v);
              setBank(v);
            }}
            options={bankSuggestions.map((b) => ({ value: b, label: b, icon: <BankLogo name={b} size={20} /> }))}
            placeholder="Select or type a bank / provider"
            creatable
            createIcon={(v) => <BankLogo name={v} size={20} />}
          />
          {errors.bank && <p className={errorClass}>{errors.bank}</p>}
          <p className="mt-1 text-xs text-gray-400">
            Use the same name as in your transactions and statements, so they land on this account.
          </p>
        </div>

        <div>
          <label htmlFor="sa-name" className={labelClass}>Account name</label>
          <input id="sa-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Jago Main" className={inputClass} />
          {errors.name && <p className={errorClass}>{errors.name}</p>}
          <p className="mt-1 text-xs text-gray-400">
            Two accounts at the same bank? Give each its own name and use that name in transactions.
          </p>
        </div>

        <div>
          <div className="mb-1 flex items-center gap-1.5">
            <label htmlFor="sa-type" className="text-xs font-medium text-gray-600 dark:text-gray-300">
              Type
            </label>
            <button
              type="button"
              onClick={() => setGuide("type")}
              aria-label="Explain account type options"
              className="inline-flex h-4 w-4 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-primary-600 dark:hover:bg-gray-800 dark:hover:text-primary-400"
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </div>
          <Select
            id="sa-type"
            value={type}
            onChange={(v) => {
              const nextType = v as AccountType;
              setType(nextType);
              if (nextType === "investment" && simplePurpose === "general") {
                setSimplePurpose("investment");
              }
            }}
            options={TYPE_SELECT_OPTIONS}
          />
        </div>

        <div>
          <div className="mb-1 flex items-center gap-1.5">
            <label htmlFor="sa-purpose" className="text-xs font-medium text-gray-600 dark:text-gray-300">
              Purpose
            </label>
            <button
              type="button"
              onClick={() => setGuide("purpose")}
              aria-label="Explain account purpose options"
              className="inline-flex h-4 w-4 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-primary-600 dark:hover:bg-gray-800 dark:hover:text-primary-400"
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </div>
          <Select
            id="sa-purpose"
            value={simplePurpose}
            onChange={(v) => setSimplePurpose(v as SimplePurpose)}
            options={SIMPLE_PURPOSE_OPTIONS}
            searchable={false}
          />
          <p className="mt-1 text-xs text-gray-400">
            {simplePurpose === "emergency_fund"
              ? "Counts toward your emergency reserve and runway months on Summary."
              : simplePurpose === "investment"
                ? "Tracked on Investments and your portfolio card on Summary."
                : "Standard spending or savings account."}
          </p>
        </div>

        <div>
          <label htmlFor="sa-target" className={labelClass}>Target goal (optional)</label>
          <MoneyInput id="sa-target" value={targetAmount} onChange={setTargetAmount} />
          <p className="mt-1 text-xs text-gray-400">
            Track savings progress against a goal amount. Leave 0 if not needed.
          </p>
        </div>

        <div className="rounded-lg border border-gray-100 p-4 dark:border-gray-800">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={hasStarting}
              onChange={(e) => setHasStarting(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-500"
            />
            <span>
              <span className="font-medium text-gray-900 dark:text-white">Set a starting balance</span>
              <span className="block text-xs text-gray-500 dark:text-gray-400">
                For accounts without e-statements, like cash or e-wallets. Accounts with statements take their balance from
                the statement.
              </span>
            </span>
          </label>
          {hasStarting && (
            // Stacked: the month + year picker doesn't fit half the drawer's width.
            <div className="mt-4 flex flex-col gap-3">
              <div>
                <label htmlFor="sa-start" className={labelClass}>Balance</label>
                <MoneyInput id="sa-start" value={startingBalance} onChange={setStartingBalance} />
              </div>
              <div>
                <span className={labelClass}>At the start of</span>
                <MonthSelector value={startingMonth} onChange={setStartingMonth} className="w-full" />
              </div>
            </div>
          )}
        </div>
      </form>
      )}
    </Drawer>

    <Modal
      isOpen={guide !== null}
      onClose={() => setGuide(null)}
      title={guide === "type" ? "Account type options" : "Account purpose options"}
      maxW="md:max-w-lg"
      footer={
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setGuide(null)}
            className={buttonClass("primary", "md")}
          >
            Got it
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {guide === "type"
            ? "Type describes what kind of financial product this account is."
            : "Purpose determines which tracker on Summary and Investments counts this account (one role per account)."}
        </p>
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
          {(guide === "type" ? TYPE_META : PURPOSE_META).map((item) => (
            <li key={item.value} className="flex items-start gap-3 px-4 py-3">
              <CategoryIllustration
                category={item.value}
                type={guide === "type" ? "account_type" : "account_purpose"}
                size={36}
                className="mt-0.5"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{item.label}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  {item.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
    </>
  );
};
