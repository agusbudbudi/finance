import { useEffect, useState } from "react";
import { Account } from "../../types/account";
import { Drawer } from "../common/Drawer";
import { BankLogo } from "../common/BankLogo";
import { formatCurrency } from "../../utils/formatters";
import { toast } from "../common/Toast";
import { MoneyInput } from "../common/form";
import { SegmentedControl } from "../common/SegmentedControl";
import { buttonClass, ButtonSpinner } from "../common/Button";
import { useSubmitting } from "../../hooks/useSubmitting";

interface AdjustBalanceDrawerProps {
  account: Account | null;
  onClose: () => void;
  onConfirm: (accountId: string, newBalance: number) => Promise<void>;
}

export const AdjustBalanceDrawer = ({
  account,
  onClose,
  onConfirm,
}: AdjustBalanceDrawerProps) => {
  const [isAdding, setIsAdding] = useState(true);
  const [amount, setAmount] = useState(0);

  useEffect(() => {
    if (account) {
      setIsAdding(true);
      setAmount(0);
    }
  }, [account]);

  const balance = account?.balance ?? 0;
  const newBalance = isAdding ? balance + amount : Math.max(0, balance - amount);

  const { busy, submit } = useSubmitting();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || amount <= 0) return;

    try {
      await onConfirm(account.id, newBalance);
      toast.success(
        "Balance updated",
        `${account.name} · ${formatCurrency(newBalance)}`,
      );
      onClose();
    } catch {
      toast.error("Couldn't update balance", "Please try again.");
    }
  };

  return (
    <Drawer
      isOpen={!!account}
      onClose={onClose}
      title="Adjust balance"
      closeOnEscape
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className={buttonClass("secondary", "lg", "flex-1")}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="adjust-balance-form"
            disabled={amount <= 0 || busy}
            aria-busy={busy || undefined}
            className={`inline-flex h-11 flex-[2] items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              isAdding
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {busy && <ButtonSpinner />}
            {isAdding ? "Confirm deposit" : "Confirm withdrawal"}
          </button>
        </div>
      }
    >
      {account && (
      <form
        id="adjust-balance-form"
        onSubmit={submit(handleSubmit)}
        className="flex flex-col gap-5"
      >
        <div className="flex items-center gap-3 rounded-lg border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-800 dark:bg-gray-800/50">
          <BankLogo name={account.bank} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
              {account.name}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Current {formatCurrency(account.balance)}
            </p>
          </div>
        </div>

        <SegmentedControl
          aria-label="Adjustment direction"
          value={isAdding ? "add" : "withdraw"}
          onChange={(v) => setIsAdding(v === "add")}
          options={[
            { value: "add", label: "Add funds (+)", tone: "positive" },
            { value: "withdraw", label: "Withdraw (-)", tone: "negative" },
          ]}
        />

        <div>
          <label
            htmlFor="adjust-amount"
            className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400"
          >
            Amount to {isAdding ? "add" : "withdraw"}
          </label>
          <MoneyInput id="adjust-amount" value={amount} onChange={setAmount} size="lg" autoFocus />
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            New balance:{" "}
            <strong
              className={`font-semibold tabular-nums ${
                isAdding
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {formatCurrency(newBalance)}
            </strong>
          </p>
        </div>
      </form>
      )}
    </Drawer>
  );
};
