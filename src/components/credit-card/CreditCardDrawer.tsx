import { ReactNode, useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Trash2 } from "lucide-react";
import { CreditCard, CreditCardTransaction } from "../../types/creditCard";
import { formatCurrency } from "../../utils/formatters";
import { cardUsage } from "../../utils/creditCard";
import { Drawer } from "../common/Drawer";
import { Select } from "../common/Select";
import { BankLogo } from "../common/BankLogo";
import { CategoryIllustration } from "../simple-mode/CategoryIllustration";
import { categoryLabel, expenseCategoryOptions } from "../expense/expenseMeta";
import { DetailList } from "../common/layout";
import { MoneyInput, errorClass, inputClass, labelClass } from "../common/form";
import { Button, buttonClass } from "../common/Button";

/**
 * Categories card usage was logged under before it went through Spending. Kept only so older charges
 * still show a proper label and drawing; new charges carry the Spending category.
 */
const LEGACY_USAGE: Record<string, { label: string; illustration: string }> = {
  Food: { label: "Food & Dining", illustration: "Food & Beverage" },
  Transport: { label: "Transport", illustration: "Transportation" },
};
export const usageIllustration = (category: string) => LEGACY_USAGE[category]?.illustration ?? category;
export const usageLabel = (category: string) => LEGACY_USAGE[category]?.label ?? categoryLabel(category);

const DEFAULT_USAGE_CATEGORY = "Food & Drink";

export interface ProfilePayload {
  bank: string;
  cardName: string;
  lastFourDigits: string;
  creditLimit: number;
  statementDate: number;
  dueDate: number;
}
export interface UsagePayload {
  merchant: string;
  amount: number;
  category: string;
}

interface CreditCardDrawerProps {
  mode: "usage" | "profile" | "view" | null;
  /** The usage entry shown in "view" mode. */
  transaction?: CreditCardTransaction | null;
  /** True when the entry was mirrored from an expense in Spending. */
  transactionLinked?: boolean;
  onDeleteTransaction?: (tx: CreditCardTransaction) => void;
  /** Shown as a delete button while editing an existing card. */
  onDeleteCard?: () => void;
  card: CreditCard | undefined;
  onClose: () => void;
  onSaveProfile: (p: ProfilePayload) => Promise<void>;
  onLogUsage: (u: UsagePayload) => Promise<void>;
}



export const CreditCardDrawer = ({
  mode,
  card,
  transaction,
  transactionLinked = false,
  onClose,
  onSaveProfile,
  onLogUsage,
  onDeleteTransaction,
  onDeleteCard,
}: CreditCardDrawerProps) => {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Usage form
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState(0);
  const [category, setCategory] = useState(DEFAULT_USAGE_CATEGORY);

  // Profile form
  const [bank, setBank] = useState("");
  const [cardName, setCardName] = useState("");
  const [lastFour, setLastFour] = useState("");
  const [limit, setLimit] = useState(0);
  const [statementDate, setStatementDate] = useState("20");
  const [dueDate, setDueDate] = useState("5");

  // Reset from the current card every time the drawer opens (the card can hydrate after mount).
  useEffect(() => {
    if (!mode || mode === "view") return;
    setErrors({});
    if (mode === "usage") {
      setMerchant("");
      setAmount(0);
      setCategory(DEFAULT_USAGE_CATEGORY);
    } else {
      setBank(card?.bank ?? "");
      setCardName(card?.cardName ?? "");
      setLastFour(card?.lastFourDigits ?? "");
      setLimit(card?.creditLimit ?? 0);
      setStatementDate(String(card?.billingCycle.statementDate ?? 20));
      setDueDate(String(card?.billingCycle.dueDate ?? 5));
    }
  }, [mode, card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Same list as the Spending form, since the usage is saved as an expense.
  const catOptions = useMemo(() => expenseCategoryOptions(), []);

  const run = async (fn: () => Promise<void>) => {
    setSaving(true);
    try {
      await fn();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const submitUsage = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!merchant.trim()) next.merchant = "Merchant is required";
    if (!amount || amount <= 0) next.amount = "Amount must be greater than 0";
    if (Object.keys(next).length) return setErrors(next);
    run(() => onLogUsage({ merchant: merchant.trim(), amount, category })).catch(() => {});
  };

  const submitProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const sd = parseInt(statementDate, 10);
    const dd = parseInt(dueDate, 10);
    const next: Record<string, string> = {};
    if (!bank.trim()) next.bank = "Bank is required";
    if (!cardName.trim()) next.cardName = "Card name is required";
    if (!/^\d{4}$/.test(lastFour)) next.lastFour = "Enter the last 4 digits";
    if (!limit || limit <= 0) next.limit = "Credit limit must be greater than 0";
    if (isNaN(sd) || sd < 1 || sd > 31) next.statementDate = "1–31";
    if (isNaN(dd) || dd < 1 || dd > 31) next.dueDate = "1–31";
    if (Object.keys(next).length) return setErrors(next);
    run(() =>
      onSaveProfile({
        bank: bank.trim(),
        cardName: cardName.trim(),
        lastFourDigits: lastFour,
        creditLimit: limit,
        statementDate: sd,
        dueDate: dd,
      }),
    ).catch(() => {});
  };

  const usageForm = (
    <form id="cc-form" onSubmit={submitUsage} className="flex flex-col gap-4">
      <div>
        <label htmlFor="cc-amount" className={labelClass}>Amount</label>
        <MoneyInput id="cc-amount" value={amount} onChange={setAmount} size="lg" invalid={!!errors.amount} autoFocus />
        {errors.amount && <p className={errorClass}>{errors.amount}</p>}
        {card && amount > cardUsage(card).available && (
          <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
            This is more than the remaining limit of {formatCurrency(cardUsage(card).available)}.
          </p>
        )}
      </div>
      <div>
        <label htmlFor="cc-merchant" className={labelClass}>Merchant</label>
        <input
          id="cc-merchant"
          type="text"
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
          placeholder="e.g. Starbucks, Tokopedia"
          className={inputClass}
        />
        {errors.merchant && <p className={errorClass}>{errors.merchant}</p>}
      </div>
      <div>
        <label htmlFor="cc-category" className={labelClass}>Category</label>
        <Select id="cc-category" value={category} onChange={setCategory} options={catOptions} />
      </div>
      <p className="rounded-md bg-gray-50 px-3.5 py-2.5 text-xs text-gray-500 dark:bg-gray-800/60 dark:text-gray-400">
        Saved as an expense in Spending paid with this card, so it counts toward spending and the current
        statement cycle.
      </p>
    </form>
  );

  const profileForm = (
    <form id="cc-form" onSubmit={submitProfile} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="cc-bank" className={labelClass}>Bank</label>
          <input id="cc-bank" value={bank} onChange={(e) => setBank(e.target.value)} placeholder="e.g. Mandiri" className={inputClass} />
          {errors.bank && <p className={errorClass}>{errors.bank}</p>}
        </div>
        <div>
          <label htmlFor="cc-last4" className={labelClass}>Last 4 digits</label>
          <input
            id="cc-last4"
            inputMode="numeric"
            maxLength={4}
            value={lastFour}
            onChange={(e) => setLastFour(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="0000"
            className={`${inputClass} font-mono tracking-widest`}
          />
          {errors.lastFour && <p className={errorClass}>{errors.lastFour}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="cc-name" className={labelClass}>Card name</label>
        <input id="cc-name" value={cardName} onChange={(e) => setCardName(e.target.value)} placeholder="e.g. Mandiri Platinum" className={inputClass} />
        {errors.cardName && <p className={errorClass}>{errors.cardName}</p>}
      </div>
      <div>
        <label htmlFor="cc-limit" className={labelClass}>Credit limit</label>
        <MoneyInput id="cc-limit" value={limit} onChange={setLimit} invalid={!!errors.limit} />
        {errors.limit && <p className={errorClass}>{errors.limit}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="cc-stmt" className={labelClass}>Statement day</label>
          <input id="cc-stmt" type="number" min={1} max={31} value={statementDate} onChange={(e) => setStatementDate(e.target.value)} className={inputClass} />
          {errors.statementDate && <p className={errorClass}>{errors.statementDate}</p>}
        </div>
        <div>
          <label htmlFor="cc-due" className={labelClass}>Due day (next month)</label>
          <input id="cc-due" type="number" min={1} max={31} value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
          {errors.dueDate && <p className={errorClass}>{errors.dueDate}</p>}
        </div>
      </div>
    </form>
  );

  const submitLabel = mode === "usage" ? "Log usage" : card ? "Save card" : "Create card";
  const title =
    mode === "view" ? "Card usage" : mode === "usage" ? "Log card usage" : card ? "Edit card" : "Set up card";

  /* ── Detail view ── */
  const details =
    mode === "view" &&
    transaction &&
    (() => {
      let when = transaction.date;
      try {
        when = format(parseISO(transaction.date), transaction.date.length > 10 ? "EEEE, d MMMM yyyy · HH:mm" : "EEEE, d MMMM yyyy");
      } catch {
        /* keep raw */
      }
      const rows: [string, ReactNode][] = [
        ["Date", when],
        ["Category", usageLabel(transaction.category)],
        [
          "Card",
          card ? (
            <span key="card" className="inline-flex items-center gap-2">
              <BankLogo name={card.bank} size={18} />
              <span>
                {card.cardName} ·· {card.lastFourDigits}
              </span>
            </span>
          ) : (
            "-"
          ),
        ],
        ["Cycle", "Current statement cycle"],
        ["Source", transactionLinked ? "Expense in Spending" : "Logged on this page"],
      ];
      return (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <CategoryIllustration category={usageIllustration(transaction.category)} size={48} />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-gray-900 dark:text-white">{transaction.merchant}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{usageLabel(transaction.category)}</p>
            </div>
          </div>
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Amount</span>
            <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
              {formatCurrency(transaction.amount)}
            </p>
            {card && card.creditLimit > 0 && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {((transaction.amount / card.creditLimit) * 100).toFixed(1)}% of your credit limit
              </p>
            )}
          </div>
          <DetailList rows={rows} />
          {transactionLinked && (
            <p className="rounded-md bg-gray-50 px-3.5 py-2.5 text-xs text-gray-500 dark:bg-gray-800/60 dark:text-gray-400">
              This charge comes from an expense. Edit or delete it in Spending and the card updates with it.
            </p>
          )}
        </div>
      );
    })();

  const viewFooter = transaction && (
    <div className="flex gap-2">
      {!transactionLinked && onDeleteTransaction && (
        <button
          type="button"
          onClick={() => onDeleteTransaction(transaction)}
          aria-label="Remove usage"
          className={buttonClass("danger-icon", "lg", "shrink-0")}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        className={buttonClass("secondary", "lg", "flex-1")}
      >
        Close
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={mode !== null}
      onClose={onClose}
      title={title}
      closeOnEscape
      footer={
        mode === "view" ? (
          <div key="view">{viewFooter}</div>
        ) : (
        <div key="form" className="flex gap-2">
          {mode === "profile" && card && onDeleteCard && (
            <button
              type="button"
              onClick={onDeleteCard}
              aria-label="Delete card"
              title="Delete card"
              className={buttonClass("danger-icon", "lg", "shrink-0")}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={buttonClass("secondary", "lg", "flex-1")}
          >
            Cancel
          </button>
          <Button
            type="submit"
            form="cc-form"
            loading={saving}
            className="flex-[2]"
          >
            {submitLabel}
          </Button>
        </div>
        )
      }
    >
      {mode === "view" ? details : mode === "usage" ? usageForm : profileForm}
    </Drawer>
  );
};
