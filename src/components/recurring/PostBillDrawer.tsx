import { format, parseISO } from "date-fns";
import { AlertCircle, Loader2 } from "lucide-react";
import { RecurringTransaction } from "../../types/recurring";
import { formatCurrency } from "../../utils/formatters";
import { billForMonth } from "../../utils/recurring";
import { BankLogo } from "../common/BankLogo";
import { buttonClass } from "../common/Button";
import { Drawer } from "../common/Drawer";
import { DetailList } from "../common/layout";
import { CategoryIllustration } from "../simple-mode/CategoryIllustration";

interface PostBillDrawerProps {
  bill: RecurringTransaction | null;
  month: string; // yyyy-MM
  paidFrom: { bank: string; label: string; isCard: boolean } | null;
  isPosting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirm step before posting a recurring bill for the selected month. */
export const PostBillDrawer = ({ bill, month, paidFrom, isPosting, onCancel, onConfirm }: PostBillDrawerProps) => {
  const monthLabel = format(parseISO(`${month}-01`), "MMMM yyyy");
  const info = bill ? billForMonth(bill, month) : null;

  return (
    <Drawer
      isOpen={!!bill}
      // Don't let the panel close mid-post.
      onClose={isPosting ? () => {} : onCancel}
      title="Post recurring bill"
      closeOnEscape={!isPosting}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} disabled={isPosting} className={buttonClass("secondary", "lg", "flex-1")}>
            Cancel
          </button>
          <button type="button" onClick={onConfirm} disabled={isPosting} className={buttonClass("primary", "lg", "flex-[2]")}>
            {isPosting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isPosting ? "Posting…" : "Post now"}
          </button>
        </div>
      }
    >
      {bill && info && (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <CategoryIllustration category={bill.category} size={48} />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-gray-900 dark:text-white">{bill.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{bill.category}</p>
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Amount to post</span>
            <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
              {formatCurrency(info.amount)}
            </p>
            {info.occurrences > 1 && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {formatCurrency(bill.amount)} × {info.occurrences} weeks
              </p>
            )}
          </div>

          <DetailList
            rows={[
              ["Billing month", monthLabel],
              ["Expense date", info.dueDate ? format(parseISO(info.dueDate), "d MMM yyyy") : "-"],
              [
                "Deducted from",
                paidFrom ? (
                  <span className="inline-flex items-center gap-2">
                    <BankLogo name={paidFrom.bank} size={18} />
                    {paidFrom.label}
                  </span>
                ) : (
                  "-"
                ),
              ],
            ]}
          />

          <div className="flex items-start gap-2.5 rounded-md bg-amber-50/70 px-3.5 py-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Records a "Recurring: {bill.name}" expense on its due date in {monthLabel}
              {paidFrom?.isCard ? " and adds it to the card's current cycle." : " and deducts it from the account balance."}{" "}
              Once posted, the bill is locked; delete that expense in Spending to unlock it.
            </span>
          </div>
        </div>
      )}
    </Drawer>
  );
};
