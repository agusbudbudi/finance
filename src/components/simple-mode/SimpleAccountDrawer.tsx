import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Trash2 } from "lucide-react";
import type { Account, AccountType } from "../../types/account";
import { Drawer } from "../common/Drawer";
import { Select } from "../common/Select";
import { MonthSelector } from "../common/MonthSelector";
import { MoneyInput, errorClass, inputClass, labelClass } from "../common/form";
import { Button, buttonClass } from "../common/Button";
import { BankLogo } from "../common/BankLogo";
import { ACCOUNT_TYPE_OPTIONS } from "../buckets/AccountDrawer";

export type AccountPayload = Omit<Account, "id">;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Account being edited; null to add one. */
  account: Account | null;
  /** New account only: start from this bank name (e.g. one found in transactions). */
  prefillBank?: string;
  /** Bank names to offer: the Simple mode config's banks plus names found in transactions. */
  bankSuggestions: string[];
  onSave: (payload: AccountPayload, id?: string) => Promise<void>;
  onDelete?: (account: Account) => void;
}

/**
 * Add / edit an account for Simple mode. No balance field: balances come from e-statements and
 * transactions. Only accounts without statements (cash, e-wallets) need a starting balance.
 */
export const SimpleAccountDrawer = ({ isOpen, onClose, account, prefillBank, bankSuggestions, onSave, onDelete }: Props) => {
  const [name, setName] = useState("");
  const [bank, setBank] = useState("");
  const [type, setType] = useState<AccountType>("savings");
  const [hasStarting, setHasStarting] = useState(false);
  const [startingBalance, setStartingBalance] = useState(0);
  const [startingMonth, setStartingMonth] = useState(format(new Date(), "yyyy-MM"));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setName(account?.name ?? prefillBank ?? "");
    setBank(account?.bank ?? prefillBank ?? "");
    setType(account?.type ?? "savings");
    setHasStarting(!!account?.startingMonth);
    setStartingBalance(account?.startingBalance ?? 0);
    setStartingMonth(account?.startingMonth ?? format(new Date(), "yyyy-MM"));
  }, [isOpen, account, prefillBank]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Account name is required";
    if (!bank.trim()) next.bank = "Bank or provider is required";
    if (Object.keys(next).length) return setErrors(next);
    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          bank: bank.trim(),
          type,
          // Full mode fields: kept as they were, defaults for a new account.
          purpose: account?.purpose ?? "daily_spending",
          balance: account?.balance ?? 0,
          isActive: account?.isActive ?? true,
          isSalaryAccount: account?.isSalaryAccount,
          targetAmount: account?.targetAmount,
          startingBalance: hasStarting ? startingBalance : undefined,
          startingMonth: hasStarting ? startingMonth : undefined,
        },
        account?.id,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={account ? "Edit account" : "Add account"}
      closeOnEscape
      footer={
        <div className="flex gap-2">
          {account && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(account)}
              aria-label="Delete account"
              title="Delete account"
              className={buttonClass("danger-icon", "lg", "shrink-0")}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={onClose} className={buttonClass("secondary", "lg", "flex-1")}>
            Cancel
          </button>
          <Button type="submit" form="simple-account-form" loading={saving} className="flex-[2]">
            {account ? "Save account" : "Add account"}
          </Button>
        </div>
      }
    >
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
          <label htmlFor="sa-type" className={labelClass}>Type</label>
          <Select id="sa-type" value={type} onChange={(v) => setType(v as AccountType)} options={ACCOUNT_TYPE_OPTIONS} />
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
    </Drawer>
  );
};
