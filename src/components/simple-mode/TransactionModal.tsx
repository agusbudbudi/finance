import { Controller, type Resolver, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ArrowRight, Edit2, Search, Trash2 } from "lucide-react";
import { CategoryIllustration, categoryOptions, parseSubCategoryValue, subCategoryOptions } from "./CategoryIllustration";
import { Select } from "../common/Select";
import { DatePicker } from "../common/DatePicker";
import { useSimpleModeConfig } from "../../hooks/useSimpleModeConfig";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { format, parseISO } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { Modal } from "../common/Modal";
import { Drawer } from "../common/Drawer";
import { SimpleTransaction } from "../../types/simpleTransaction";
import { toast } from "../common/Toast";
import { confirmDialog } from "../common/ConfirmDialog";
import { BankLogo } from "../common/BankLogo";
import { DetailList } from "../common/layout";
import { errorClass, labelClass } from "../common/form";
import { SegmentedControl } from "../common/SegmentedControl";
import { Button, buttonClass } from "../common/Button";
import { isCardBillPayment, isNotCounted, notCountedLabel } from "../../utils/simpleFlows";
import { useCreditCardStore } from "../../stores/useCreditCardStore";

const expenseSchema = z.object({
  date: z.string().min(1, "Date is required"),
  fromBank: z.string().optional(),
  creditCardName: z.string().optional(),
  /** Bayar Kartu Kredit only: which card the bill was for ("" = match automatically). */
  paidCard: z.string().optional(),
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
  /** Bayar Kartu Kredit only: which card the bill was for ("" = match automatically). */
  paidCard: z.string().optional(),
  toBank: z.string().min(1, "Receiving bank is required"),
  amount: z.number().min(1, "Amount must be greater than 0"),
  category: z.string().min(1, "Category is required"),
  subCategory: z.string().min(1, "Sub category is required"),
  description: z.string().optional(),
  fromCC: z.boolean().default(false),
});

type FormData = z.infer<typeof expenseSchema> & z.infer<typeof incomeSchema>;

/** The card a saved bill payment was for (kept in creditCardName, since it wasn't paid by card). */
const paidCardOf = (tx: SimpleTransaction) => (isCardBillPayment(tx) ? tx.creditCardName || "" : "");

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "expense" | "income";
  initialData?: SimpleTransaction | null;
  /** Render as a right-side drawer that pushes page content (desktop) instead of a centered modal. */
  asDrawer?: boolean;
  /** "view" opens a read-only detail panel with an Edit button (drawer only). */
  mode?: "view" | "edit";
  /** New expense only: start as paid with this credit card (e.g. opened from the Credit Card page). */
  presetCreditCard?: string;
}

export const TransactionModal = ({
  isOpen,
  onClose,
  type,
  initialData,
  asDrawer = false,
  mode = "edit",
  presetCreditCard,
}: TransactionModalProps) => {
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
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    // The schema switches between expense and income; both validate into the merged FormData shape.
    resolver: zodResolver(schema) as unknown as Resolver<FormData>,
    defaultValues: {
      date: format(new Date(), "yyyy-MM-dd"),
      fromCC: false,
      amount: 0,
      description: "",
      fromBank: "",
      creditCardName: "",
      paidCard: "",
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
          paidCard: paidCardOf(initialData),
          toBank: initialData.toBank || "",
          category: initialData.category || "",
          subCategory: initialData.subCategory || "",
        });
      } else {
        const preset = !isIncome && presetCreditCard ? presetCreditCard : "";
        reset({
          date: format(new Date(), "yyyy-MM-dd"),
          fromCC: !!preset,
          amount: 0,
          description: "",
          fromBank: "",
          creditCardName: preset,
          paidCard: "",
          toBank: "",
          category: "",
          subCategory: "",
        });
      }
    }
  }, [isOpen, initialData, reset, isIncome, presetCreditCard]);

  const fromCC = watch("fromCC");
  const selectedCategory = watch("category");
  const selectedSub = watch("subCategory");
  // Bayar Kartu Kredit from a bank: ask which card instead of "Transfer to".
  const payingCardBill = isCardBillPayment({ type, fromCC, category: selectedCategory, subCategory: selectedSub });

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

  const setUpAccounts = useAccountsStore((s) => s.accounts);
  const withLogo = (names: string[]) =>
    names.map((n) => ({ value: n, label: n, icon: <BankLogo name={n} size={20} /> }));
  const bankNames = [...new Set([...(config?.banks ?? []), ...setUpAccounts.map((a) => a.name)])];
  const banks = withLogo(bankNames);
  // A new expense started from a card: the "Paid with" choice is fixed to credit card.
  const cardOnly = !isIncome && !initialData && !!presetCreditCard;
  // The cards set up on the Credit Card page (config names only until a card exists), plus a
  // preset or the edited transaction's own card name, so the select never shows empty.
  const setUpCards = useCreditCardStore((s) => s.cards);
  const creditCards = [
    ...(setUpCards.length > 0
      ? setUpCards.map((c) => ({ value: c.cardName, label: c.cardName, icon: <BankLogo name={c.bank} size={20} /> }))
      : withLogo(config?.creditCards ?? [])),
  ];
  for (const extra of [presetCreditCard, initialData?.creditCardName]) {
    if (extra && !creditCards.some((o) => o.value === extra)) creditCards.push(...withLogo([extra]));
  }
  const categoryMap = (isIncome ? config?.incomeCategories : config?.categories) ?? {};

  // Every category › sub category pair, so the user can search a sub category directly.
  const quickPickOptions = useMemo(
    () => subCategoryOptions((isIncome ? config?.incomeCategories : config?.categories) ?? {}, type),
    [config, isIncome, type],
  );

  const quickPick = (value: string) => {
    const pair = parseSubCategoryValue(value);
    if (!pair) return;
    setValue("category", pair.category, { shouldValidate: true, shouldDirty: true });
    setValue("subCategory", pair.subCategory, { shouldValidate: true, shouldDirty: true });
  };

  const onSubmit = async (data: FormData) => {
    const paying = isCardBillPayment({ type, fromCC: data.fromCC, category: data.category, subCategory: data.subCategory });
    const txData = {
      type: type,
      date: data.date,
      fromBank: isIncome ? (initialData?.fromBank || "Outside") : (data.fromCC ? "" : (data.fromBank || "")),
      creditCardName: !isIncome && data.fromCC ? data.creditCardName : paying ? data.paidCard || "" : "",
      // A card bill payment isn't a move to another bank account.
      toBank: paying ? "" : data.toBank,
      amount: data.amount,
      category: data.category,
      subCategory: data.subCategory,
      description: data.description || "",
      fromCC: isIncome ? false : data.fromCC,
    };

    const noun = isIncome ? "Income" : "Expense";
    const amountText = `Rp ${data.amount.toLocaleString("id-ID")}`;
    try {
      const id = initialData?.id ?? crypto.randomUUID();
      if (initialData) {
        await updateTransaction(id, txData);
        toast.success(`${noun} updated`, amountText);
      } else {
        await addTransaction({
          ...txData,
          id,
          createdAt: new Date().toISOString(),
        });
        toast.success(`${noun} saved`, `${amountText} · ${data.category}`);
      }
      if (isCardBillPayment(txData)) {
        const settled = useCreditCardStore
          .getState()
          .cards.flatMap((c) => c.statements)
          .find((s) => s.paidByTxId === id);
        if (settled) {
          toast.success("Card statement paid", `${format(parseISO(`${settled.month}-01`), "MMMM yyyy")} · Rp ${settled.totalSpent.toLocaleString("id-ID")}`);
        } else if (useCreditCardStore.getState().cards.some((c) => c.statements.some((s) => !s.isPaid))) {
          // The payment is saved either way; this only says the card still shows a bill as unpaid.
          toast.error("Statement still unpaid", "No unpaid statement dated on or before this payment is covered by its amount.");
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message === "billed") {
        toast.error("Already on a card statement", "This charge was billed when the cycle closed, so it can't be edited.");
        return;
      }
      console.error(err);
      toast.error(`Couldn't save ${noun.toLowerCase()}`, "Please try again.");
      return;
    }
    
    reset();
    onClose();
  };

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
      paidCard: paidCardOf(initialData),
      toBank: initialData.toBank || "",
      category: initialData.category || "",
      subCategory: initialData.subCategory || "",
    });
    setIsViewing(true);
  };
  const submitLabel = initialData ? "Save changes" : isIncome ? "Save income" : "Save expense";

  const sourceError = errors.fromBank || errors.creditCardName;

  const form = (
    <form id="transaction-form" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      {/* Amount */}
      <div>
        <label htmlFor="tx-amount" className={labelClass}>Amount</label>
        <div className="flex h-14 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 focus-within:border-primary-500 dark:border-gray-800 dark:bg-gray-900">
          <span className="text-lg font-semibold text-gray-400">Rp</span>
          {/* Shown as Rupiah (1.250.000) while typing; stored as a plain number. */}
          <Controller
            control={control}
            name="amount"
            render={({ field }) => (
              <input
                id="tx-amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoFocus={isOpen}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value ? Number(field.value).toLocaleString("id-ID") : ""}
                onChange={(e) => field.onChange(Number(e.target.value.replace(/\D/g, "")) || 0)}
                className="w-full bg-transparent text-2xl font-bold text-gray-900 outline-none dark:text-white"
                placeholder="0"
              />
            )}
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
          {cardOnly ? (
            // Opened from the Credit Card page: always paid by card, only which card is asked.
            <span className={labelClass}>Credit card</span>
          ) : (
            <>
              <span className={labelClass}>Paid with</span>
              <SegmentedControl
                aria-label="Paid with"
                value={fromCC ? "cc" : "bank"}
                onChange={(v) => setValue("fromCC", v === "cc")}
                options={[
                  { value: "bank", label: "Bank / wallet" },
                  { value: "cc", label: "Credit card" },
                ]}
              />
            </>
          )}
          <div className={cardOnly ? "" : "mt-2"}>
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

      <div>
        <label htmlFor="tx-quick-pick" className={labelClass}>{isIncome ? "Find category" : "Find sub category"}</label>
        <Select
          id="tx-quick-pick"
          value=""
          onChange={quickPick}
          options={quickPickOptions}
          searchable
          placeholder={isIncome ? "Search, e.g. bonus, refund" : "Search, e.g. kopi, bensin, kos"}
          triggerIcon={<Search className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />}
          disabled={isLoading}
        />
        <p className="mt-1 text-xs text-gray-400">Fills both fields below — or pick the category first.</p>
      </div>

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

      {payingCardBill && setUpCards.length > 0 && (
        <div>
          <label htmlFor="tx-paidcard" className={labelClass}>Card paid</label>
          <Controller
            control={control}
            name="paidCard"
            render={({ field }) => (
              <Select
                id="tx-paidcard"
                value={field.value ?? ""}
                onChange={field.onChange}
                options={setUpCards.map((c) => ({
                  value: c.cardName,
                  label: `${c.cardName} ·· ${c.lastFourDigits}`,
                  icon: <BankLogo name={c.bank} size={20} />,
                }))}
                emptyOption={setUpCards.length > 1 ? "Any card (match automatically)" : `${setUpCards[0].cardName} ·· ${setUpCards[0].lastFourDigits}`}
              />
            )}
          />
          <p className="mt-1 text-xs text-gray-400">
            Marks that card's oldest unpaid statement as paid when this amount covers it.
          </p>
        </div>
      )}

      {!isIncome && !fromCC && !payingCardBill && (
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
        className={buttonClass("secondary", "lg", "flex-1")}
      >
        {cameFromView ? "Back" : "Cancel"}
      </button>
      <Button
        type="submit"
        form="transaction-form"
        loading={isSubmitting}
        className="flex-[2]"
      >
        {submitLabel}
      </Button>
    </div>
  );

  const details = initialData && (() => {
    const tx = initialData;
    const from = isIncome ? "" : tx.fromCC ? tx.creditCardName || "Credit card" : tx.fromBank;
    const isSwitching = isNotCounted(tx);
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
              {notCountedLabel(tx)}
            </p>
          )}
        </div>
        <DetailList rows={rows} />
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
        className={buttonClass("danger-icon", "lg", "shrink-0")}
      >
        <Trash2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => setIsViewing(false)}
        className={buttonClass("primary", "lg", "flex-1")}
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
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      closeOnEscape
      footer={
        // Distinct keys: otherwise React reuses the "Edit" <button> as the submit button,
        // its type flips to "submit" mid-click and the browser submits the form.
        isViewing ? <div key="view">{viewActions}</div> : <div key="edit">{actions}</div>
      }
    >
      {isViewing ? details : form}
    </Drawer>
  );
};
