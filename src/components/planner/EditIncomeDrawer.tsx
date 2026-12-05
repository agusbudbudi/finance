import { useEffect, useState } from "react";
import { Drawer } from "../common/Drawer";
import { formatCurrency } from "../../utils/formatters";
import { MoneyInput } from "../common/form";
import { Button, buttonClass } from "../common/Button";
import { useSubmitting } from "../../hooks/useSubmitting";

interface EditIncomeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  salary: number;
  freelance: number;
  other: number;
  onSave: (salary: number, other: number) => Promise<void>;
}

export const EditIncomeDrawer = ({
  isOpen,
  onClose,
  salary,
  freelance,
  other,
  onSave,
}: EditIncomeDrawerProps) => {
  const [salaryVal, setSalaryVal] = useState(salary);
  const [otherVal, setOtherVal] = useState(other);

  useEffect(() => {
    if (isOpen) {
      setSalaryVal(salary);
      setOtherVal(other);
    }
  }, [isOpen, salary, other]);

  const total = salaryVal + freelance + otherVal;

  const { busy, submit } = useSubmitting();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(salaryVal, otherVal);
    onClose();
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      closeOnEscape
      title="Monthly income"
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className={buttonClass("secondary", "lg", "flex-1")}
          >
            Cancel
          </button>
          <Button
            type="submit"
            form="edit-income-form"
            loading={busy}
            className="flex-[2]"
          >
            Save income
          </Button>
        </div>
      }
    >
      <form
        id="edit-income-form"
        onSubmit={submit(handleSubmit)}
        className="flex flex-col gap-4"
      >
        <div>
          <label
            htmlFor="income-salary"
            className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400"
          >
            Monthly salary
          </label>
          <MoneyInput id="income-salary" value={salaryVal} onChange={setSalaryVal} size="lg" autoFocus />
          <p className="mt-1 text-xs text-gray-400">
            Also updates your default salary in profile settings.
          </p>
        </div>

        <div>
          <label
            htmlFor="income-other"
            className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400"
          >
            Other fixed income (optional)
          </label>
          <MoneyInput id="income-other" value={otherVal} onChange={setOtherVal} />
        </div>

        <div className="rounded-md bg-gray-50 px-3.5 py-2.5 text-xs dark:bg-gray-800/60">
          <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
            <span>Side / freelance income (auto-synced)</span>
            <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
              {formatCurrency(freelance)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between border-t border-gray-200 pt-1.5 text-sm font-semibold dark:border-gray-700">
            <span className="text-gray-700 dark:text-gray-200">Total income</span>
            <span className="text-emerald-600 tabular-nums dark:text-emerald-400">
              {formatCurrency(total)}
            </span>
          </div>
        </div>
      </form>
    </Drawer>
  );
};
