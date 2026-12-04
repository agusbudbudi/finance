import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ArrowRight, Edit2, Trash2, X } from "lucide-react";
import { CategoryIllustration, categoryOptions } from "./CategoryIllustration";
import { Select } from "../common/Select";
import { DatePicker } from "../common/DatePicker";
import { useSimpleModeConfig } from "../../hooks/useSimpleModeConfig";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { format, parseISO } from "date-fns";
import { useEffect, useState } from "react";
import { Modal } from "../common/Modal";
import { SimpleTransaction } from "../../types/simpleTransaction";
import { toast } from "../common/Toast";
import { confirmDialog } from "../common/ConfirmDialog";
import { BankLogo } from "../common/BankLogo";

const expenseSchema = z.object({
  date: z.string().min(1, "Date is required"),
  fromBank: z.string().optional(),
  creditCardName: z.string().optional(),
  toBank: z.string().optional(),
  amount: z.number().min(1, "Amount must be greater than 0"),
  category: z.string().min(1, "Category is required"),
  subCategory: z.string().min(1, "Sub category is required"),
  description: z.string().optional(),
  fromCC: z.boolean(),
});

const incomeSchema = z.object({
  date: z.string().min(1, "Date is required"),
  fromBank: z.string().optional(),
  creditCardName: z.string().optional(),
  toBank: z.string().min(1, "Receiving bank is required"),
  amount: z.number().min(1, "Amount must be greater than 0"),
  category: z.string().min(1, "Category is required"),
  subCategory: z.string().min(1, "Sub category is required"),
  description: z.string().optional(),
  fromCC: z.boolean().default(false),
});

type FormData = z.infer<typeof expenseSchema> & z.infer<typeof incomeSchema>;

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "expense" | "income";
  initialData?: SimpleTransaction | null;
  /** Render as a right-side drawer that pushes page content (desktop) instead of a centered modal. */
  asDrawer?: boolean;
  /** "view" opens a read-only detail panel with an Edit button (drawer only). */
  mode?: "view" | "edit";
}

export const TransactionModal = ({ isOpen, onClose, type, initialData, asDrawer = false, mode = "edit" }: TransactionModalProps) => {
  const { config, isLoading } = useSimpleModeConfig();
  const { addTransaction, updateTransaction, deleteTransaction } = useSimpleTransactionStore();
  // View mode only makes sense for an existing transaction.
  const [isViewing, setIsViewing] = useState(false);
  useEffect(() => {
    if (isOpen) setIsViewing(mode === "view" && !!initialData);
  }, [isOpen, mode, initialData]);

  const isIncome = type === "income";
  const schema = isIncome ? incomeSchema : expenseSchema;

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: format(new Date(), "yyyy-MM-dd"),
      fromCC: false,
      amount: 0,
      description: "",
      fromBank: "",
      creditCardName: "",
      toBank: "",
      category: "",
      subCategory: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        reset({
          date: initialData.date,
          fromCC: initialData.fromCC || false,
          amount: initialData.amount,
          description: initialData.description || "",
          fromBank: initialData.fromBank || "",
          creditCardName: initialData.creditCardName || "",
          toBank: initialData.toBank || "",
          category: initialData.category || "",
          subCategory: initialData.subCategory || "",
        });
      } else {
        reset({
          date: format(new Date(), "yyyy-MM-dd"),
          fromCC: false,
          amount: 0,
          description: "",
          fromBank: "",
          creditCardName: "",
          toBank: "",
          category: "",
          subCategory: "",
        });
      }
    }
  }, [isOpen, initialData, reset]);

  const fromCC = watch("fromCC");
  const selectedCategory = watch("category");

  // Reset dependent fields when fromCC or category changes
  useEffect(() => {
    if (!isIncome) {
      if (fromCC) {
        setValue("fromBank", "");
      } else {
        setValue("creditCardName", "");
      }
    }
  }, [fromCC, setValue, isIncome]);

  const withLogo = (names: string[]) =>
    names.map((n) => ({ value: n, label: n, icon: <BankLogo name={n} size={20} /> }));
  const banks = withLogo(config?.banks ?? []);
  const creditCards = withLogo(config?.creditCards ?? []);
  const categoryMap = (isIncome ? config?.incomeCategories : config?.categories) ?? {};

  const onSubmit = async (data: FormData) => {
    const txData = {
      type: type,
      date: data.date,
      fromBank: isIncome ? "Outside" : (data.fromCC ? "" : (data.fromBank || "")),
      creditCardName: (!isIncome && data.fromCC) ? data.creditCardName : "",
      toBank: data.toBank,
      amount: data.amount,
      category: data.category,
      subCategory: data.subCategory,
      description: data.description || "",
      fromCC: isIncome ? false : data.fromCC,
    };

    const noun = isIncome ? "Income" : "Expense";
    const amountText = `Rp ${data.amount.toLocaleString("id-ID")}`;
    try {
      if (initialData) {
        await updateTransaction(initialData.id, txData);
        toast.success(`${noun} updated`, amountText);
      } else {
        await addTransaction({
          ...txData,
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
        });
        toast.success(`${noun} saved`, `${amountText} · ${data.category}`);
      }
    } catch (err) {
      console.error(err);
      toast.error(`Couldn't save ${noun.toLowerCase()}`, "Please try again.");
      return;
    }
    
    reset();
    onClose();
  };

  // Close drawer with Escape
  useEffect(() => {
    if (!asDrawer || !isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asDrawer, isOpen, onClose]);

  const title = isViewing
    ? isIncome ? "Income details" : "Expense details"
    : initialData
      ? isIncome ? "Edit income" : "Edit expense"
      : isIncome ? "Record income" : "Add expense";
  // Cancel in an edit opened from the detail view goes back to the detail view.
  const cameFromView = mode === "view" && !!initialData;
  const handleCancel = () => {
    if (!cameFromView || !initialData) return onClose();
    // Drop unsaved edits and show the details again.
    reset({
      date: initialData.date,
      fromCC: initialData.fromCC || false,
      amount: initialData.amount,
      description: initialData.description || "",
      fromBank: initialData.fromBank || "",
      creditCardName: initialData.creditCardName || "",
      toBank: initialData.toBank || "",
      category: initialData.category || "",
      subCategory: initialData.subCategory || "",
    });
    setIsViewing(true);
  };
  const submitLabel = initialData ? "Save changes" : isIncome ? "Save income" : "Save expense";

  const labelClass = "mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400";
  const errorClass = "mt-1 text-xs text-rose-500";
  const sourceError = errors.fromBank || errors.creditCardName;

  const segment = (active: boolean) =>
    `h-10 flex-1 rounded-md text-sm font-semibold transition-colors ${
      active
        ? "bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white"
        : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
    }`;

  const form = (
    <form id="transaction-form" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      {/* Amount */}
      <div>
        <label htmlFor="tx-amount" className={labelClass}>Amount</label>
        <div className="flex h-14 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 focus-within:border-primary-500 dark:border-gray-800 dark:bg-gray-900">
          <span className="text-lg font-semibold text-gray-400">Rp</span>
          <input
            id="tx-amount"
            type="number"
            inputMode="numeric"
            autoFocus={isOpen}
            {...register("amount", { valueAsNumber: true })}
            className="w-full bg-transparent text-2xl font-bold text-gray-900 outline-none dark:text-white"
            placeholder="0"
          />
        </div>
        {errors.amount && <p className={errorClass}>{errors.amount.message}</p>}
      </div>

      {/* Date */}
      <div>
        <label htmlFor="tx-date" className={labelClass}>{isIncome ? "Date received" : "Date"}</label>
        <Controller
          control={control}
          name="date"
          render={({ field }) => (
            <DatePicker id="tx-date" value={field.value} onChange={field.onChange} />
          )}
        />
        {errors.date && <p className={errorClass}>{errors.date.message}</p>}
      </div>

      {!isIncome && (
        <div>
          <span className={labelClass}>Paid with</span>
          <div role="group" aria-label="Paid with" className="flex gap-1 rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
            <button type="button" aria-pressed={!fromCC} onClick={() => setValue("fromCC", false)} className={segment(!fromCC)}>
              Bank / wallet
            </button>
            <button type="button" aria-pressed={!!fromCC} onClick={() => setValue("fromCC", true)} className={segment(!!fromCC)}>
              Credit card
            </button>
          </div>
          <div className="mt-2">
            <Controller
              key={fromCC ? "cc" : "bank"}
              control={control}
              name={fromCC ? "creditCardName" : "fromBank"}
              render={({ field }) => (
                <Select
                  aria-label={fromCC ? "Credit card" : "Bank or wallet"}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  options={fromCC ? creditCards : banks}
                  placeholder={`Select ${fromCC ? "credit card" : "bank / wallet"}`}
                  disabled={isLoading}
                />
              )}
            />
          </div>
          {sourceError && <p className={errorClass}>Source is required</p>}
        </div>
      )}

      {isIncome && (
        <div>
          <label htmlFor="tx-tobank" className={labelClass}>Deposit to bank / wallet</label>
          <Controller
            control={control}
            name="toBank"
            render={({ field }) => (
              <Select
                id="tx-tobank"
                value={field.value ?? ""}
                onChange={field.onChange}
                options={banks}
                placeholder="Select destination bank"
                disabled={isLoading}
              />
            )}
          />
          {errors.toBank && <p className={errorClass}>{errors.toBank.message}</p>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="tx-category" className={labelClass}>{isIncome ? "Income category" : "Category"}</label>
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <Select
                id="tx-category"
                value={field.value}
                onChange={(v) => {
                  // Clear sub category only when the user picks another category.
                  if (v !== field.value) setValue("subCategory", "");
                  field.onChange(v);
                }}
                options={categoryOptions(Object.keys(categoryMap), type)}
                disabled={isLoading}
              />
            )}
          />
          {errors.category && <p className={errorClass}>{errors.category.message}</p>}
        </div>
        <div>
          <label htmlFor="tx-sub" className={labelClass}>{isIncome ? "Details" : "Sub category"}</label>
          <Controller
            control={control}
            name="subCategory"
            render={({ field }) => (
              <Select
                id="tx-sub"
                value={field.value}
                onChange={field.onChange}
                options={(selectedCategory && categoryMap[selectedCategory]) || []}
                placeholder={selectedCategory ? "Select" : "Pick category first"}
                disabled={!selectedCategory || isLoading}
              />
            )}
          />
          {errors.subCategory && <p className={errorClass}>{errors.subCategory.message}</p>}
        </div>
      </div>

      {!isIncome && !fromCC && (
        <div>
          <label htmlFor="tx-transfer" className={labelClass}>Transfer to (optional)</label>
          <Controller
            control={control}
            name="toBank"
            render={({ field }) => (
              <Select
                id="tx-transfer"
                value={field.value ?? ""}
                onChange={field.onChange}
                options={banks}
                emptyOption="Not a transfer"
                disabled={isLoading}
              />
            )}
          />
          <p className="mt-1 text-xs text-gray-400">Use with "Switching Out" when moving money to savings.</p>
        </div>
      )}

      <div>
        <label htmlFor="tx-desc" className={labelClass}>{isIncome ? "Description (optional)" : "Description"}</label>
        <textarea
          id="tx-desc"
          {...register("description")}
          className="min-h-[88px] w-full resize-none rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-gray-800 dark:bg-gray-900 dark:text-white"
          placeholder={isIncome ? "Where did this income come from?" : "What was this for?"}
        />
      </div>
    </form>
  );

  const actions = (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={handleCancel}
        className="h-11 flex-1 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
      >
        {cameFromView ? "Back" : "Cancel"}
      </button>
      <button
        type="submit"
        form="transaction-form"
        className="h-11 flex-[2] rounded-lg bg-primary-500 text-sm font-semibold text-white hover:bg-primary-600"
      >
        {submitLabel}
      </button>
    </div>
  );

  const details = initialData && (() => {
    const tx = initialData;
    const from = isIncome ? "" : tx.fromCC ? tx.creditCardName || "Credit card" : tx.fromBank;
    const isSwitching = tx.subCategory === (isIncome ? "Switching In" : "Switching Out");
    const rows: [string, React.ReactNode][] = [
      ["Date", format(parseISO(tx.date), "EEEE, d MMMM yyyy")],
      ["Category", tx.category || "—"],
      [isIncome ? "Details" : "Sub category", tx.subCategory || "—"],
    ];
    if (!isIncome)
      rows.push([
        "Paid with",
        <span key="p" className="flex items-center gap-2">
          {from && <BankLogo name={from} size={18} />}
          {from || "—"}
          {tx.fromCC && (
            <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[11px] font-semibold text-purple-600 dark:bg-purple-900/30 dark:text-purple-300">
              Credit card
            </span>
          )}
        </span>,
      ]);
    if (tx.toBank)
      rows.push([
        isIncome ? "Deposited to" : "Transfer to",
        <span key="t" className="flex items-center gap-1.5">
          {!isIncome && from && (
            <>
              <BankLogo name={from} size={18} />
              <span className="text-gray-500">{from}</span>
              <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
            </>
          )}
          <BankLogo name={tx.toBank} size={18} />
          <span className="text-emerald-600 dark:text-emerald-400">{tx.toBank}</span>
        </span>,
      ]);
    rows.push(["Description", tx.description || <span className="text-gray-400">No description</span>]);
    if (tx.createdAt) rows.push(["Recorded", format(parseISO(tx.createdAt), "d MMM yyyy, HH:mm")]);

    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <CategoryIllustration category={tx.category} type={type} size={48} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
              {tx.description || tx.subCategory || tx.category}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{format(parseISO(tx.date), "d MMM yyyy")}</p>
          </div>
        </div>
        <div>
          <p
            className={`text-3xl font-bold tracking-tight ${
              isSwitching ? "text-gray-400" : isIncome ? "text-emerald-600 dark:text-emerald-400" : "text-gray-900 dark:text-white"
            }`}
          >
            {isIncome ? "+ " : ""}Rp {tx.amount.toLocaleString("id-ID")}
          </p>
          {isSwitching && (
            <p className="mt-1 text-xs text-gray-500">
              {isIncome ? "Switching In — not counted as income." : "Switching Out — not counted as spending."}
            </p>
          )}
        </div>
        <dl className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-4 px-4 py-3 text-sm">
              <dt className="w-28 shrink-0 text-gray-500 dark:text-gray-400">{k}</dt>
              <dd className="min-w-0 flex-1 break-words text-gray-900 dark:text-white">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  })();

  const viewActions = (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={async () => {
          if (!initialData) return;
          const ok = await confirmDialog({
            title: `Delete this ${isIncome ? "income" : "expense"}?`,
            description: "This action can't be undone.",
          });
          if (!ok) return;
          try {
            await deleteTransaction(initialData.id);
            toast.success(`${isIncome ? "Income" : "Expense"} deleted`);
            onClose();
          } catch {
            toast.error(`Couldn't delete ${isIncome ? "income" : "expense"}`, "Please try again.");
          }
        }}
        aria-label="Delete"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-gray-800 dark:hover:bg-rose-900/20"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => setIsViewing(false)}
        className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white hover:bg-primary-600"
      >
        <Edit2 className="h-4 w-4" />
        Edit {isIncome ? "income" : "expense"}
      </button>
    </div>
  );

  if (!asDrawer) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title={title} maxW="md:max-w-lg" footer={actions}>
        {form}
      </Modal>
    );
  }

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div className="fixed inset-0 z-[60] bg-black/40 md:hidden" onClick={onClose} aria-hidden="true" />
      )}
      <aside
        aria-label={title}
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`fixed inset-y-0 right-0 z-[70] w-full max-w-md transition-all duration-300 ease-out md:sticky md:top-0 md:z-auto md:max-w-none md:shrink-0 md:self-start md:translate-x-0 md:overflow-hidden ${
          isOpen ? "translate-x-0 md:ml-5 md:w-[400px] md:opacity-100" : "translate-x-full md:ml-0 md:w-0 md:opacity-0"
        }`}
      >
        <div className="flex h-full w-full flex-col bg-white md:h-[calc(100dvh-6rem)] md:w-[400px] md:rounded-lg md:border md:border-gray-100 dark:bg-gray-900 md:dark:border-gray-800">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800">
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">{isOpen && (isViewing ? details : form)}</div>
          <div className="border-t border-gray-100 px-5 py-4 dark:border-gray-800">
            {/* Distinct keys: otherwise React reuses the "Edit" <button> as the submit button,
                its type flips to "submit" mid-click and the browser submits the form. */}
            {isViewing ? <div key="view">{viewActions}</div> : <div key="edit">{actions}</div>}
          </div>
        </div>
      </aside>
    </>
  );
};
