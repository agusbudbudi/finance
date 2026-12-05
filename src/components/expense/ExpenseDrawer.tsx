import { ReactNode, useEffect, useMemo } from "react";
import { format, parseISO } from "date-fns";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit2, Trash2 } from "lucide-react";
import { Expense } from "../../types/expense";
import { formatCurrency } from "../../utils/formatters";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { useCreditCardStore } from "../../stores/useCreditCardStore";
import { expenseSchema, ExpenseFormData } from "../../services/validators/expenseSchema";
import { BankLogo } from "../common/BankLogo";
import { DatePicker } from "../common/DatePicker";
import { Drawer } from "../common/Drawer";
import { Select, SelectOption } from "../common/Select";
import { CategoryIllustration } from "../simple-mode/CategoryIllustration";
import {
  categoryLabel,
  expenseCategoryOptions,
  expenseTitle,
  illustrationCategory,
  PaidFrom,
} from "./expenseMeta";
import { DetailList } from "../common/layout";
import { errorClass, labelClass } from "../common/form";
import { buttonClass } from "../common/Button";

export type ExpenseDrawerState =
  | { mode: "add" }
  | { mode: "edit"; expense: Expense }
  | {
      mode: "view";
      expense: Expense;
      paidFrom: PaidFrom;
      /** Why this record can't be edited (allocation / posted bill), or undefined when it can. */
      editBlockedReason?: string;
    }
  | null;

interface ExpenseDrawerProps {
  state: ExpenseDrawerState;
  onClose: () => void;
  /** Persist a new expense. Resolve true on success so the drawer closes. */
  /** Save the form: a new expense, or edits to `editingId`. Resolve true on success. */
  onSubmit: (data: ExpenseFormData, editingId?: string) => Promise<boolean>;
  onEdit: (expense: Expense) => void;
  /** From edit mode, go back to the detail view. */
  onBackToView: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}

const todayISO = () => format(new Date(), "yyyy-MM-dd");
const emptyForm = (): ExpenseFormData => ({ date: todayISO(), amount: "", category: "Food & Drink", accountId: "", note: "" });

const safeFormat = (iso: string | undefined, pattern: string) => {
  if (!iso) return "";
  try {
    return format(parseISO(iso), pattern);
  } catch {
    return iso;
  }
};


export const ExpenseDrawer = ({ state, onClose, onSubmit, onEdit, onBackToView, onDelete }: ExpenseDrawerProps) => {
  const { accounts } = useAccountsStore();
  const { cards } = useCreditCardStore();
  const isOpen = state !== null;
  const isAdd = state?.mode === "add";
  const editing = state?.mode === "edit" ? state.expense : null;
  const isForm = isAdd || !!editing;

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormData>({ resolver: zodResolver(expenseSchema), defaultValues: emptyForm() });

  // Fresh form when adding; the record's values when editing.
  useEffect(() => {
    if (isAdd) reset(emptyForm());
    else if (editing)
      reset({
        date: editing.date.slice(0, 10),
        amount: String(editing.amount),
        category: editing.category,
        accountId: editing.accountId,
        note: editing.note,
      });
  }, [isAdd, editing?.id, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const accountOptions: SelectOption[] = useMemo(
    () => [
      ...accounts.map((a) => ({
        value: a.id,
        label: `${a.bank} · ${a.name} (${formatCurrency(a.balance)})`,
        group: "Bank & wallets",
        icon: <BankLogo name={a.bank} size={18} />,
      })),
      ...cards.map((c) => ({
        value: c.id,
        label: `${c.cardName || c.bank} ·· ${c.lastFourDigits}`,
        group: "Credit cards",
        icon: <BankLogo name={c.bank} size={18} />,
      })),
    ],
    [accounts, cards],
  );
  const categoryOptions = useMemo(() => expenseCategoryOptions(), []);

  const submit = handleSubmit(async (data) => {
    if (!(await onSubmit(data, editing?.id))) return;
    if (editing) onBackToView(editing);
    else onClose();
  });

  /* ── Add form ── */
  const form = (
    <form id="expense-form" onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <label htmlFor="exp-amount" className={labelClass}>Amount</label>
        <Controller
          name="amount"
          control={control}
          render={({ field }) => (
            <div
              className={`flex h-14 items-center gap-2 rounded-lg border bg-white px-4 focus-within:border-primary-500 dark:bg-gray-900 ${
                errors.amount ? "border-rose-400" : "border-gray-200 dark:border-gray-800"
              }`}
            >
              <span className="text-lg font-semibold text-gray-400">Rp</span>
              <input
                id="exp-amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={field.value ? Number(field.value).toLocaleString("id-ID") : ""}
                onChange={(ev) => field.onChange(ev.target.value.replace(/\D/g, ""))}
                className="w-full bg-transparent text-2xl font-bold text-gray-900 outline-none dark:text-white"
                placeholder="0"
              />
            </div>
          )}
        />
        {errors.amount && <p className={errorClass}>{errors.amount.message}</p>}
      </div>

      <div>
        <label htmlFor="exp-date" className={labelClass}>Date</label>
        <Controller
          name="date"
          control={control}
          render={({ field }) => <DatePicker id="exp-date" value={field.value} onChange={field.onChange} />}
        />
        {errors.date && <p className={errorClass}>{errors.date.message}</p>}
      </div>

      <div>
        <label htmlFor="exp-category" className={labelClass}>Category</label>
        <Controller
          name="category"
          control={control}
          render={({ field }) => (
            <Select id="exp-category" value={field.value} onChange={field.onChange} options={categoryOptions} />
          )}
        />
        {errors.category && <p className={errorClass}>{errors.category.message}</p>}
      </div>

      <div>
        <label htmlFor="exp-account" className={labelClass}>Paid from</label>
        <Controller
          name="accountId"
          control={control}
          render={({ field }) => (
            <Select
              id="exp-account"
              value={field.value}
              onChange={field.onChange}
              options={accountOptions}
              placeholder="Select account or card"
            />
          )}
        />
        {errors.accountId && <p className={errorClass}>{errors.accountId.message}</p>}
      </div>

      <div>
        <label htmlFor="exp-note" className={labelClass}>Note / merchant (optional)</label>
        <input
          id="exp-note"
          type="text"
          {...register("note")}
          placeholder="e.g. Starbucks, Gojek, PLN"
          className="h-11 w-full rounded-lg border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-gray-800 dark:bg-gray-900 dark:text-white"
        />
      </div>
    </form>
  );

  const addActions = (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => (editing ? onBackToView(editing) : onClose())}
        className={buttonClass("secondary", "lg", "flex-1")}
      >
        {editing ? "Back" : "Cancel"}
      </button>
      <button
        type="submit"
        form="expense-form"
        disabled={isSubmitting}
        className={buttonClass("primary", "lg", "flex-[2]")}
      >
        {editing ? "Save changes" : "Save expense"}
      </button>
    </div>
  );

  /* ── Detail view ── */
  const view = state?.mode === "view" ? state : null;
  const isAllocation = view?.expense.type === "allocation";

  const details =
    view &&
    (() => {
      const { expense, paidFrom } = view;
      // Allocation records carry a full timestamp; manual expenses are date-only.
      const hasTime = expense.date.length > 10;
      const rows: [string, ReactNode][] = [
        ["Date", safeFormat(expense.date, hasTime ? "EEEE, d MMMM yyyy · HH:mm" : "EEEE, d MMMM yyyy")],
        ["Category", categoryLabel(expense.category)],
        [
          isAllocation ? "Source" : "Paid from",
          <span key="acc" className="inline-flex items-center gap-2">
            {paidFrom.bank && <BankLogo name={paidFrom.bank} size={18} />}
            <span>
              {paidFrom.label}
              {expense.accountType === "credit_card" && <span className="text-gray-400"> · Credit card</span>}
            </span>
          </span>,
        ],
        ["Type", isAllocation ? "Allocation transfer (Budget)" : "Manual expense"],
        ["Note", expense.note || <span className="text-gray-400">—</span>],
        ["Logged", safeFormat(expense.createdAt, "d MMM yyyy, HH:mm")],
      ];

      return (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <CategoryIllustration category={illustrationCategory(expense)} size={48} />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-gray-900 dark:text-white">{expenseTitle(expense)}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {isAllocation ? "Allocation" : categoryLabel(expense.category)}
              </p>
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Amount</span>
            <p
              className={`mt-1 text-3xl font-bold tracking-tight tabular-nums ${
                isAllocation ? "text-primary-600 dark:text-primary-300" : "text-gray-900 dark:text-white"
              }`}
            >
              {isAllocation ? "" : "− "}
              {formatCurrency(expense.amount)}
            </p>
          </div>

          <DetailList rows={rows} />
          {view.editBlockedReason && (
            <p className="rounded-md bg-gray-50 px-3.5 py-2.5 text-xs text-gray-500 dark:bg-gray-800/60 dark:text-gray-400">
              {view.editBlockedReason}
            </p>
          )}
        </div>
      );
    })();

  const viewActions = view && (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => onDelete(view.expense)}
        aria-label="Delete"
        className={buttonClass("danger-icon", "lg", "shrink-0")}
      >
        <Trash2 className="h-4 w-4" />
      </button>
      {view.editBlockedReason ? (
        <button type="button" onClick={onClose} className={buttonClass("secondary", "lg", "flex-1")}>
          Close
        </button>
      ) : (
        <button type="button" onClick={() => onEdit(view.expense)} className={buttonClass("primary", "lg", "flex-1")}>
          <Edit2 className="h-4 w-4" />
          Edit
        </button>
      )}
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isAdd ? "Log expense" : editing ? "Edit expense" : isAllocation ? "Allocation details" : "Expense details"}
      closeOnEscape
      footer={
        // Distinct keys so React never reuses a view button as the form's submit button.
        isForm ? <div key="form">{addActions}</div> : <div key="view">{viewActions}</div>
      }
    >
      {isForm ? form : details}
    </Drawer>
  );
};
