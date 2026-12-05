import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Account } from "../../types/account";
import { Allocation } from "../../types/budget";
import { CATEGORY_LABELS } from "../../utils/constants";
import { formatCurrency } from "../../utils/formatters";
import { Drawer } from "../common/Drawer";
import { BankLogo } from "../common/BankLogo";
import { buttonClass } from "../common/Button";

interface ConfirmDistributeDrawerProps {
  allocation: Allocation | null;
  salaryAccount?: Account;
  targetAccount?: Account;
  onClose: () => void;
  onConfirm: () => void;
  /** True while the transfer is being recorded; blocks double submits. */
  isSubmitting?: boolean;
}

export const ConfirmDistributeDrawer = ({
  allocation,
  salaryAccount,
  targetAccount,
  onClose,
  onConfirm,
  isSubmitting = false,
}: ConfirmDistributeDrawerProps) => {
  return (
    <Drawer
      isOpen={!!allocation}
      onClose={isSubmitting ? () => {} : onClose}
      title="Confirm distribution"
      closeOnEscape={!isSubmitting}
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={buttonClass("secondary", "lg", "flex-1")}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={buttonClass("primary", "lg", "flex-[2]")}
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSubmitting ? "Recording transfer…" : "Confirm transfer"}
          </button>
        </div>
      }
    >
      {allocation && (
      <div className="flex flex-col gap-5">
        <div className="rounded-lg border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40">
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
            Amount to distribute
          </span>
          <p className="mt-1 text-2xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
            {formatCurrency(allocation.amount)}
          </p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {allocation.name} ·{" "}
            {CATEGORY_LABELS[allocation.category] || allocation.category}
          </p>
        </div>

        <dl className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
          <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
            <dt className="text-gray-500 dark:text-gray-400">From</dt>
            <dd className="flex items-center gap-2 font-medium text-gray-900 dark:text-white">
              {salaryAccount ? (
                <>
                  <BankLogo name={salaryAccount.bank} size={18} />
                  <span>
                    {salaryAccount.bank} · {salaryAccount.name}
                  </span>
                </>
              ) : (
                <span className="text-rose-600 dark:text-rose-400">
                  No primary salary account
                </span>
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
            <dt className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
              <ArrowRight className="h-3.5 w-3.5" />
              To
            </dt>
            <dd className="flex items-center gap-2 font-medium text-gray-900 dark:text-white">
              {targetAccount ? (
                <>
                  <BankLogo name={targetAccount.bank} size={18} />
                  <span>
                    {targetAccount.bank} · {targetAccount.name}
                  </span>
                </>
              ) : (
                <span>{allocation.toAccount}</span>
              )}
            </dd>
          </div>
        </dl>

        <div className="flex items-start gap-2.5 rounded-md bg-amber-50/70 px-3.5 py-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Confirming records an allocation transfer, deducts from your primary
            salary bucket, and adds to the target bucket. Completed items are
            locked for accounting integrity.
          </span>
        </div>
      </div>
      )}
    </Drawer>
  );
};
