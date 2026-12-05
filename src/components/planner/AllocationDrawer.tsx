import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  AlertCircle,
  CheckCircle2,
  Edit2,
  Send,
  Trash2,
  } from "lucide-react";
import { Account } from "../../types/account";
import { Allocation, AllocationCategory } from "../../types/budget";
import { ALLOCATION_CATEGORIES, CATEGORY_LABELS } from "../../utils/constants";
import { formatCurrency } from "../../utils/formatters";
import { Select, SelectOption } from "../common/Select";
import { BankLogo } from "../common/BankLogo";
import { confirmDialog } from "../common/ConfirmDialog";
import { toast } from "../common/Toast";
import { Drawer } from "../common/Drawer";
import { DetailList } from "../common/layout";
import { MoneyInput, errorClass, inputClass, labelClass } from "../common/form";
import { Button, buttonClass } from "../common/Button";
import { StatusBadge } from "../common/StatusBadge";
import { useSubmitting } from "../../hooks/useSubmitting";

interface AllocationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  allocation: Allocation | null;
  mode?: "view" | "edit";
  accounts: Account[];
  totalIncome: number;
  onSave: (
    payload: {
      name: string;
      category: AllocationCategory;
      amount: number;
      toAccount: string;
    },
    existingId?: string,
  ) => Promise<void>;
  onDelete?: (allocation: Allocation) => Promise<void>;
  onDistribute?: (allocation: Allocation) => void;
}

export const AllocationDrawer = ({
  isOpen,
  onClose,
  allocation,
  mode = "edit",
  accounts,
  totalIncome,
  onSave,
  onDelete,
  onDistribute,
}: AllocationDrawerProps) => {
  const [isViewing, setIsViewing] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<AllocationCategory>("other");
  const [amount, setAmount] = useState(0);
  const [toAccount, setToAccount] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const resetFromAlloc = (alloc: Allocation | null) => {
    setErrors({});
    if (alloc) {
      setName(alloc.name);
      setCategory(alloc.category);
      setAmount(alloc.amount);
      setToAccount(alloc.toAccount);
    } else {
      setName("");
      setCategory("savings");
      setAmount(0);
      setToAccount(accounts[0]?.id || "");
    }
  };

  useEffect(() => {
    if (!isOpen) {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      return;
    }
    setIsViewing(mode === "view" && !!allocation);
    resetFromAlloc(allocation);
  }, [isOpen, mode, allocation]); // eslint-disable-line react-hooks/exhaustive-deps

  const cameFromView = mode === "view" && !!allocation && !isViewing;
  const handleCancel = () => {
    if (cameFromView) {
      resetFromAlloc(allocation);
      setIsViewing(true);
    } else {
      onClose();
    }
  };

  const categoryOptions: SelectOption[] = useMemo(
    () =>
      ALLOCATION_CATEGORIES.map((cat) => ({
        value: cat,
        label: CATEGORY_LABELS[cat] || cat,
      })),
    [],
  );

  const accountOptions: SelectOption[] = useMemo(
    () =>
      accounts.map((acc) => ({
        value: acc.id,
        label: `${acc.bank} · ${acc.name}`,
        icon: <BankLogo name={acc.bank} size={18} />,
      })),
    [accounts],
  );

  const { busy, submit } = useSubmitting();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!amount || amount <= 0)
      nextErrors.amount = "Amount must be greater than 0";
    if (!toAccount) nextErrors.toAccount = "Target bucket is required";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const finalName =
      name.trim() || CATEGORY_LABELS[category] || category;

    try {
      await onSave(
        {
          name: finalName,
          category,
          amount,
          toAccount,
        },
        allocation?.id,
      );
      toast.success(
        allocation ? "Allocation updated" : "Allocation added",
        `${finalName} · ${formatCurrency(amount)}`,
      );
      onClose();
    } catch {
      toast.error("Couldn't save allocation", "Please try again.");
    }
  };

  const resolveAccount = (id: string) => accounts.find((a) => a.id === id);
  const salaryAccount = accounts.find((a) => a.isSalaryAccount);

  const title = isViewing
    ? "Allocation details"
    : allocation
      ? "Edit allocation"
      : "Add allocation";


  const details =
    allocation &&
    (() => {
      const targetAcc = resolveAccount(allocation.toAccount);
      const pctIncome =
        totalIncome > 0 ? (allocation.amount / totalIncome) * 100 : null;

      let completedLabel = "";
      if (allocation.completedAt) {
        try {
          completedLabel = format(
            parseISO(allocation.completedAt),
            "d MMM yyyy, HH:mm",
          );
        } catch {
          completedLabel = allocation.completedAt;
        }
      }

      const rows: [string, React.ReactNode][] = [
        ["Category", CATEGORY_LABELS[allocation.category] || allocation.category],
        [
          "Source",
          salaryAccount ? (
            <span key="src" className="inline-flex items-center gap-2">
              <BankLogo name={salaryAccount.bank} size={18} />
              <span>
                {salaryAccount.bank} · {salaryAccount.name}
              </span>
            </span>
          ) : (
            <span className="text-amber-600 dark:text-amber-400">
              No primary salary bucket set
            </span>
          ),
        ],
        [
          "Target bucket",
          targetAcc ? (
            <span key="tgt" className="inline-flex items-center gap-2">
              <BankLogo name={targetAcc.bank} size={18} />
              <span>
                {targetAcc.bank} · {targetAcc.name}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-3.5 w-3.5" />
              Not assigned
            </span>
          ),
        ],
        [
          "Status",
          allocation.isCompleted ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Distributed{completedLabel ? ` · ${completedLabel}` : ""}
            </span>
          ) : (
            <span className="text-gray-600 dark:text-gray-300">
              Pending transfer
            </span>
          ),
        ],
      ];

      return (
        <div className="flex flex-col gap-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-semibold text-gray-900 dark:text-white">
                {allocation.name}
              </p>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                {CATEGORY_LABELS[allocation.category] || allocation.category}
              </p>
            </div>
            <StatusBadge tone={allocation.isCompleted ? "success" : "neutral"}>{allocation.isCompleted ? "Distributed" : "Pending"}</StatusBadge>
          </div>

          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Allocation amount
            </span>
            <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
              {formatCurrency(allocation.amount)}
            </p>
            {pctIncome !== null && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {pctIncome.toFixed(1)}% of monthly income
              </p>
            )}
          </div>

          <DetailList rows={rows} />
        </div>
      );
    })();

  const form = (
    <form
      id="allocation-drawer-form"
      onSubmit={submit(handleSubmit)}
      className="flex flex-col gap-4"
    >
      <div>
        <label htmlFor="alloc-amount" className={labelClass}>
          Amount
        </label>
        <MoneyInput id="alloc-amount" value={amount} onChange={setAmount} size="lg" autoFocus={isOpen} />
        {errors.amount && <p className={errorClass}>{errors.amount}</p>}
      </div>

      <div>
        <label htmlFor="alloc-name" className={labelClass}>
          Name
        </label>
        <input
          id="alloc-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          placeholder="e.g. Monthly Savings, Emergency Buffer"
        />
      </div>

      <div>
        <label htmlFor="alloc-category" className={labelClass}>
          Category
        </label>
        <Select
          id="alloc-category"
          value={category}
          onChange={(val) => setCategory(val as AllocationCategory)}
          options={categoryOptions}
        />
      </div>

      <div>
        <label htmlFor="alloc-account" className={labelClass}>
          Target bucket
        </label>
        <Select
          id="alloc-account"
          value={toAccount}
          onChange={setToAccount}
          options={accountOptions}
          placeholder="Select target bucket"
        />
        {errors.toAccount && <p className={errorClass}>{errors.toAccount}</p>}
      </div>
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
        form="allocation-drawer-form"
        loading={busy}
        className="flex-[2]"
      >
        {allocation ? "Save changes" : "Add allocation"}
      </Button>
    </div>
  );

  const viewActions = allocation && (
    <div className="flex gap-2">
      {!allocation.isCompleted && onDelete && (
        <button
          type="button"
          onClick={async () => {
            const ok = await confirmDialog({
              title: `Delete "${allocation.name}"?`,
              description: "This planned allocation item will be removed.",
            });
            if (!ok) return;
            try {
              await onDelete(allocation);
              toast.success("Allocation deleted", allocation.name);
              onClose();
            } catch {
              toast.error("Couldn't delete allocation", "Please try again.");
            }
          }}
          aria-label="Delete"
          className={buttonClass("danger-icon", "lg", "shrink-0")}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}

      {!allocation.isCompleted ? (
        <>
          <button
            type="button"
            onClick={() => setIsViewing(false)}
            className={buttonClass("secondary", "lg", "flex-1")}
          >
            <Edit2 className="h-4 w-4" />
            Edit
          </button>
          {onDistribute && (
            <button
              type="button"
              onClick={() => onDistribute(allocation)}
              className={buttonClass("primary", "lg", "flex-[1.3]")}
            >
              <Send className="h-4 w-4" />
              Distribute
            </button>
          )}
        </>
      ) : (
        <button
          type="button"
          onClick={onClose}
          className={buttonClass("secondary", "lg", "flex-1")}
        >
          Close
        </button>
      )}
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
