import { useEffect, useMemo, useState } from "react";
import { Modal } from "../common/Modal";
import { Select, SelectOption } from "../common/Select";
import { DatePicker } from "../common/DatePicker";
import { BankLogo } from "../common/BankLogo";
import { toast } from "../common/Toast";
import { useExpenseStore } from "../../stores/useExpenseStore";
import { useFreelanceStore } from "../../stores/useFreelanceStore";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { useCreditCardStore } from "../../stores/useCreditCardStore";
import { Expense } from "../../types/expense";
import { FreelanceIncome } from "../../types/freelance";
import { formatCurrency } from "../../utils/formatters";
import { Drawer } from "../common/Drawer";
import { format } from "date-fns";
import { errorClass, inputClass, labelClass } from "../common/form";
import { SegmentedControl } from "../common/SegmentedControl";
import { buttonClass, ButtonSpinner } from "../common/Button";
import { useSubmitting } from "../../hooks/useSubmitting";

interface QuickLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  asDrawer?: boolean;
  defaultType?: "expense" | "income";
}

type LogType = "expense" | "income";

const EXPENSE_CATEGORIES = [
  "Food & Drink",
  "Transportation",
  "Shopping",
  "Utilities",
  "Entertainment",
  "Health",
  "Investment",
  "Other",
];

const INCOME_CATEGORIES: FreelanceIncome["category"][] = [
  "Freelance",
  "Bonus",
  "THR",
  "Other",
];

export const QuickLogModal = ({
  isOpen,
  onClose,
  asDrawer = false,
  defaultType = "expense",
}: QuickLogModalProps) => {
  const [logType, setLogType] = useState<LogType>(defaultType);
  const { addExpense } = useExpenseStore();
  const { addIncome } = useFreelanceStore();
  const { accounts } = useAccountsStore();
  const { cards } = useCreditCardStore();

  const todayISO = format(new Date(), "yyyy-MM-dd"); // local date, not UTC
  const defaultIncomeAccount = useMemo(
    () =>
      accounts.find((a) => a.purpose === "freelance")?.id ||
      accounts[0]?.id ||
      "",
    [accounts],
  );
  const defaultExpenseAccount = useMemo(
    () =>
      accounts.find((a) => a.purpose === "daily_spending")?.id ||
      accounts[0]?.id ||
      "",
    [accounts],
  );

  const [expenseForm, setExpenseForm] = useState({
    date: todayISO,
    amount: 0,
    category: "Food & Drink",
    accountId: "",
    note: "",
  });

  const [incomeForm, setIncomeForm] = useState({
    date: todayISO,
    amount: 0,
    category: "Freelance" as FreelanceIncome["category"],
    toAccount: "",
    client: "",
    project: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      return;
    }
    setLogType(defaultType);
    setErrors({});
    setExpenseForm((prev) => ({
      ...prev,
      date: todayISO,
      accountId: prev.accountId || defaultExpenseAccount,
    }));
    setIncomeForm((prev) => ({
      ...prev,
      date: todayISO,
      toAccount: prev.toAccount || defaultIncomeAccount,
    }));
  }, [isOpen, defaultType, defaultExpenseAccount, defaultIncomeAccount, todayISO]);

  const expenseAccountOptions: SelectOption[] = useMemo(
    () => [
      ...accounts.map((acc) => ({
        value: acc.id,
        label: `${acc.bank} · ${acc.name}`,
        icon: <BankLogo name={acc.bank} size={18} />,
      })),
      ...cards.map((card) => ({
        value: card.id,
        label: `${card.bank} CC (•••• ${card.lastFourDigits})`,
        icon: <BankLogo name={card.bank} size={18} />,
      })),
    ],
    [accounts, cards],
  );

  const incomeAccountOptions: SelectOption[] = useMemo(
    () =>
      accounts.map((acc) => ({
        value: acc.id,
        label: `${acc.bank} · ${acc.name}`,
        icon: <BankLogo name={acc.bank} size={18} />,
      })),
    [accounts],
  );

  const validateExpense = () => {
    const newErrors: Record<string, string> = {};
    if (!expenseForm.amount || expenseForm.amount <= 0) {
      newErrors.amount = "Amount must be greater than 0";
    }
    if (!expenseForm.accountId) {
      newErrors.accountId = "Account or card is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateIncome = () => {
    const newErrors: Record<string, string> = {};
    if (!incomeForm.amount || incomeForm.amount <= 0) {
      newErrors.amount = "Amount must be greater than 0";
    }
    if (!incomeForm.client.trim()) {
      newErrors.client = "Source name is required";
    }
    if (!incomeForm.project.trim()) {
      newErrors.project = "Note or project is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const { busy, submit } = useSubmitting();

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateExpense()) return;

    const isBank = accounts.some((a) => a.id === expenseForm.accountId);
    const newExpense: Expense = {
      id: crypto.randomUUID(),
      date: expenseForm.date,
      amount: expenseForm.amount,
      category: expenseForm.category as Expense["category"],
      accountId: expenseForm.accountId,
      accountType: isBank ? "bank" : "credit_card",
      note: expenseForm.note.trim(),
      type: "manual",
      createdAt: new Date().toISOString(),
    };

    try {
      await addExpense(newExpense);
      toast.success(
        "Expense logged",
        `${expenseForm.note.trim() || expenseForm.category} · ${formatCurrency(expenseForm.amount)}`,
      );
      setExpenseForm({
        date: todayISO,
        amount: 0,
        category: "Food & Drink",
        accountId: defaultExpenseAccount,
        note: "",
      });
      setErrors({});
      onClose();
    } catch {
      toast.error("Couldn't log expense", "Please try again.");
    }
  };

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateIncome()) return;

    const newIncome: FreelanceIncome = {
      id: crypto.randomUUID(),
      date: incomeForm.date,
      category: incomeForm.category,
      client: incomeForm.client.trim(),
      project: incomeForm.project.trim(),
      amount: incomeForm.amount,
      receivedAt: new Date().toISOString(),
      toAccount: incomeForm.toAccount || defaultIncomeAccount,
      allocations: [],
      status: "pending",
    };

    try {
      await addIncome(newIncome);
      toast.success(
        "Income logged",
        `${incomeForm.client.trim()} · ${formatCurrency(incomeForm.amount)}`,
      );
      setIncomeForm({
        date: todayISO,
        amount: 0,
        category: "Freelance",
        toAccount: defaultIncomeAccount,
        client: "",
        project: "",
      });
      setErrors({});
      onClose();
    } catch {
      toast.error("Couldn't log income", "Please try again.");
    }
  };


  const formId = logType === "expense" ? "quick-log-expense" : "quick-log-income";

  const body = (
    <div className="flex flex-col gap-5">
      {/* Type Switcher */}
      <SegmentedControl
        aria-label="Transaction type"
        value={logType}
        onChange={(v) => {
          setLogType(v);
          setErrors({});
        }}
        options={[
          { value: "expense", label: "Expense" },
          { value: "income", label: "Income", tone: "positive" },
        ]}
      />

      {logType === "expense" ? (
        <form
          id="quick-log-expense"
          onSubmit={submit(handleSaveExpense)}
          className="flex flex-col gap-4"
        >
          {/* Amount */}
          <div>
            <label htmlFor="ql-exp-amount" className={labelClass}>
              Amount
            </label>
            <div className="flex h-14 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 focus-within:border-primary-500 dark:border-gray-800 dark:bg-gray-900">
              <span className="text-lg font-semibold text-gray-400">Rp</span>
              <input
                id="ql-exp-amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoFocus={isOpen}
                value={
                  expenseForm.amount
                    ? expenseForm.amount.toLocaleString("id-ID")
                    : ""
                }
                onChange={(e) =>
                  setExpenseForm({
                    ...expenseForm,
                    amount: Number(e.target.value.replace(/\D/g, "")) || 0,
                  })
                }
                className="w-full bg-transparent text-2xl font-bold text-gray-900 outline-none dark:text-white"
                placeholder="0"
              />
            </div>
            {errors.amount && <p className={errorClass}>{errors.amount}</p>}
          </div>

          {/* Date */}
          <div>
            <label htmlFor="ql-exp-date" className={labelClass}>
              Date
            </label>
            <DatePicker
              id="ql-exp-date"
              value={expenseForm.date}
              onChange={(val) => setExpenseForm({ ...expenseForm, date: val })}
            />
          </div>

          {/* Category */}
          <div>
            <label htmlFor="ql-exp-cat" className={labelClass}>
              Category
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {["Food & Drink", "Transportation", "Shopping", "Entertainment"].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setExpenseForm({ ...expenseForm, category: cat })
                    }
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      expenseForm.category === cat
                        ? "bg-primary-500 text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                    }`}
                  >
                    {cat}
                  </button>
                ),
              )}
            </div>
            <Select
              id="ql-exp-cat"
              value={expenseForm.category}
              onChange={(val) =>
                setExpenseForm({ ...expenseForm, category: val })
              }
              options={EXPENSE_CATEGORIES}
            />
          </div>

          {/* Paid from */}
          <div>
            <label htmlFor="ql-exp-acc" className={labelClass}>
              Paid from
            </label>
            <Select
              id="ql-exp-acc"
              value={expenseForm.accountId}
              onChange={(val) =>
                setExpenseForm({ ...expenseForm, accountId: val })
              }
              options={expenseAccountOptions}
              placeholder="Select account or card"
            />
            {errors.accountId && (
              <p className={errorClass}>{errors.accountId}</p>
            )}
          </div>

          {/* Note */}
          <div>
            <label htmlFor="ql-exp-note" className={labelClass}>
              Note / merchant
            </label>
            <input
              id="ql-exp-note"
              type="text"
              value={expenseForm.note}
              onChange={(e) =>
                setExpenseForm({ ...expenseForm, note: e.target.value })
              }
              className={inputClass}
              placeholder="e.g. Grab, Kopi Kenangan"
            />
          </div>
        </form>
      ) : (
        <form
          id="quick-log-income"
          onSubmit={submit(handleSaveIncome)}
          className="flex flex-col gap-4"
        >
          {/* Amount */}
          <div>
            <label htmlFor="ql-inc-amount" className={labelClass}>
              Amount
            </label>
            <div className="flex h-14 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 focus-within:border-primary-500 dark:border-gray-800 dark:bg-gray-900">
              <span className="text-lg font-semibold text-gray-400">Rp</span>
              <input
                id="ql-inc-amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoFocus={isOpen}
                value={
                  incomeForm.amount
                    ? incomeForm.amount.toLocaleString("id-ID")
                    : ""
                }
                onChange={(e) =>
                  setIncomeForm({
                    ...incomeForm,
                    amount: Number(e.target.value.replace(/\D/g, "")) || 0,
                  })
                }
                className="w-full bg-transparent text-2xl font-bold text-gray-900 outline-none dark:text-white"
                placeholder="0"
              />
            </div>
            {errors.amount && <p className={errorClass}>{errors.amount}</p>}
          </div>

          {/* Date */}
          <div>
            <label htmlFor="ql-inc-date" className={labelClass}>
              Date received
            </label>
            <DatePicker
              id="ql-inc-date"
              value={incomeForm.date}
              onChange={(val) => setIncomeForm({ ...incomeForm, date: val })}
            />
          </div>

          {/* Category */}
          <div>
            <label htmlFor="ql-inc-cat" className={labelClass}>
              Category
            </label>
            <Select
              id="ql-inc-cat"
              value={incomeForm.category}
              onChange={(val) =>
                setIncomeForm({
                  ...incomeForm,
                  category: val as FreelanceIncome["category"],
                })
              }
              options={INCOME_CATEGORIES}
              searchable={false}
            />
          </div>

          {/* Receiving account */}
          {incomeAccountOptions.length > 0 && (
            <div>
              <label htmlFor="ql-inc-acc" className={labelClass}>
                Deposit to
              </label>
              <Select
                id="ql-inc-acc"
                value={incomeForm.toAccount}
                onChange={(val) =>
                  setIncomeForm({ ...incomeForm, toAccount: val })
                }
                options={incomeAccountOptions}
                placeholder="Select receiving account"
              />
            </div>
          )}

          {/* Source Name */}
          <div>
            <label htmlFor="ql-inc-client" className={labelClass}>
              Source / client
            </label>
            <input
              id="ql-inc-client"
              type="text"
              value={incomeForm.client}
              onChange={(e) =>
                setIncomeForm({ ...incomeForm, client: e.target.value })
              }
              className={inputClass}
              placeholder="e.g. Client retainer, Year-end bonus"
            />
            {errors.client && <p className={errorClass}>{errors.client}</p>}
          </div>

          {/* Note / Project */}
          <div>
            <label htmlFor="ql-inc-project" className={labelClass}>
              Note / project
            </label>
            <input
              id="ql-inc-project"
              type="text"
              value={incomeForm.project}
              onChange={(e) =>
                setIncomeForm({ ...incomeForm, project: e.target.value })
              }
              className={inputClass}
              placeholder="e.g. UI Audit, Q4 Bonus"
            />
            {errors.project && <p className={errorClass}>{errors.project}</p>}
          </div>
        </form>
      )}
    </div>
  );

  const actions = (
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
        form={formId}
        disabled={busy}
        aria-busy={busy || undefined}
        className={`inline-flex h-11 flex-[2] items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          logType === "income"
            ? "bg-emerald-600 hover:bg-emerald-700"
            : "bg-primary-500 hover:bg-primary-600"
        }`}
      >
        {busy && <ButtonSpinner />}
        {logType === "income" ? "Save income" : "Save expense"}
      </button>
    </div>
  );

  if (!asDrawer) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Quick log"
        maxW="md:max-w-lg"
        footer={actions}
      >
        {body}
      </Modal>
    );
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title="Quick log"
      footer={actions}
    >
      {body}
    </Drawer>
  );
};
