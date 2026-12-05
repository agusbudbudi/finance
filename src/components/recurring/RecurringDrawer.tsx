import { ReactNode, useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { AlertCircle, CheckCircle2, Edit2, Lock, Trash2, Zap } from "lucide-react";
import { RecurringFrequency, RecurringTransaction } from "../../types/recurring";
import { formatCurrency } from "../../utils/formatters";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { useCreditCardStore } from "../../stores/useCreditCardStore";
import { billForMonth, MONTH_NAMES, WEEKDAYS } from "../../utils/recurring";
import { BankLogo } from "../common/BankLogo";
import { Drawer } from "../common/Drawer";
import { Select, SelectOption } from "../common/Select";
import { confirmDialog } from "../common/ConfirmDialog";
import { toast } from "../common/Toast";
import { CategoryIllustration, categoryOptions } from "../simple-mode/CategoryIllustration";
import { DetailList } from "../common/layout";
import { MoneyInput, errorClass, inputClass, labelClass } from "../common/form";
import { SegmentedControl } from "../common/SegmentedControl";
import { buttonClass } from "../common/Button";
import { StatusBadge } from "../common/StatusBadge";

export const RECURRING_CATEGORIES = ["Subscription", "Utilities", "Rent", "Insurance", "Loan", "Other"];

export interface RecurringPayload {
  name: string;
  amount: number;
  category: string;
  dueDay: number;
  accountId: string;
  note: string;
  frequency: RecurringFrequency;
  isActive: boolean;
  dueWeekday?: number;
  dueMonth?: number;
}

interface RecurringDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "view" | "edit";
  subscription: RecurringTransaction | null;
  selectedMonth: string;
  onSave: (payload: RecurringPayload, existingId?: string) => Promise<void>;
  onDelete: (sub: RecurringTransaction) => Promise<void>;
  onPost: (sub: RecurringTransaction) => void;
}

const FREQUENCY_LABEL: Record<string, string> = { monthly: "Monthly", yearly: "Yearly", weekly: "Weekly" };

/** Display label + bank for the account or card a bill is paid from. */
export const usePaidFrom = () => {
  const { accounts } = useAccountsStore();
  const { cards } = useCreditCardStore();
  return (accountId: string) => {
    const acc = accounts.find((a) => a.id === accountId);
    if (acc) return { bank: acc.bank, label: `${acc.bank} · ${acc.name}`, isCard: false };
    const card = cards.find((c) => c.id === accountId);
    if (card) return { bank: card.bank, label: `${card.cardName || card.bank} ·· ${card.lastFourDigits}`, isCard: true };
    return null;
  };
};

export const RecurringDrawer = ({
  isOpen,
  onClose,
  mode,
  subscription,
  selectedMonth,
  onSave,
  onDelete,
  onPost,
}: RecurringDrawerProps) => {
  const { accounts } = useAccountsStore();
  const { cards } = useCreditCardStore();
  const paidFrom = usePaidFrom();

  const [isViewing, setIsViewing] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState(0);
  const [category, setCategory] = useState("Subscription");
  const [dueDay, setDueDay] = useState("1");
  const [accountId, setAccountId] = useState("");
  const [note, setNote] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [isActive, setIsActive] = useState(true);
  const [dueWeekday, setDueWeekday] = useState("1");
  const [dueMonth, setDueMonth] = useState(String(Number(selectedMonth.slice(5, 7))));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const resetFrom = (sub: RecurringTransaction | null) => {
    setErrors({});
    setName(sub?.name ?? "");
    setAmount(sub?.amount ?? 0);
    setCategory(sub?.category ?? "Subscription");
    setDueDay(String(sub?.dueDay ?? 1));
    setAccountId(sub?.accountId ?? "");
    setNote(sub?.note ?? "");
    setFrequency(sub?.frequency ?? "monthly");
    setIsActive(sub?.isActive ?? true);
    setDueWeekday(String(sub?.dueWeekday ?? 1));
    setDueMonth(String(sub?.dueMonth ?? Number((sub?.month ?? selectedMonth).slice(5, 7))));
  };

  useEffect(() => {
    if (!isOpen) return;
    setIsViewing(mode === "view" && !!subscription);
    resetFrom(subscription);
  }, [isOpen, mode, subscription?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const cameFromView = mode === "view" && !!subscription && !isViewing;
  const handleCancel = () => {
    if (cameFromView) {
      resetFrom(subscription);
      setIsViewing(true);
    } else onClose();
  };

  const accountOptions: SelectOption[] = useMemo(
    () => [
      ...accounts.map((a) => ({
        value: a.id,
        label: `${a.bank} · ${a.name}`,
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
  const catOptions = useMemo(() => categoryOptions(RECURRING_CATEGORIES), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const day = frequency === "weekly" ? 1 : parseInt(dueDay, 10);
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Name is required";
    if (!amount || amount <= 0) next.amount = "Amount must be greater than 0";
    if (isNaN(day) || day < 1 || day > 31) next.dueDay = "Enter a day between 1 and 31";
    if (!accountId) next.accountId = "Select where this bill is paid from";
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }
    setSaving(true);
    try {
      await onSave({
          name: name.trim(),
          amount,
          category,
          dueDay: day,
          accountId,
          note: note.trim(),
          frequency,
          isActive,
          dueWeekday: frequency === "weekly" ? Number(dueWeekday) : undefined,
          dueMonth: frequency === "yearly" ? Number(dueMonth) : undefined,
        }, subscription?.id);
      toast.success(subscription ? "Recurring bill updated" : "Recurring bill added", `${name.trim()} · ${formatCurrency(amount)}`);
      onClose();
    } catch {
      toast.error("Couldn't save recurring bill", "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sub: RecurringTransaction) => {
    const ok = await confirmDialog({
      title: `Delete "${sub.name}"?`,
      description: "This recurring template will be removed for this month.",
    });
    if (!ok) return;
    try {
      await onDelete(sub);
      toast.success("Recurring bill deleted", sub.name);
      onClose();
    } catch {
      toast.error("Couldn't delete recurring bill", "Please try again.");
    }
  };

  /* ── Form ── */
  const form = (
    <form id="recurring-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="rec-amount" className={labelClass}>Amount</label>
        <MoneyInput id="rec-amount" value={amount} onChange={setAmount} size="lg" invalid={!!(errors.amount)} autoFocus={isOpen} />
        {errors.amount && <p className={errorClass}>{errors.amount}</p>}
      </div>

      <div>
        <label htmlFor="rec-name" className={labelClass}>Name</label>
        <input
          id="rec-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          placeholder="e.g. Netflix, Kos, BPJS"
        />
        {errors.name && <p className={errorClass}>{errors.name}</p>}
      </div>

      <div>
        <label htmlFor="rec-category" className={labelClass}>Category</label>
        <Select id="rec-category" value={category} onChange={setCategory} options={catOptions} />
      </div>

      <div>
        <span className={labelClass}>Frequency</span>
        <SegmentedControl
          aria-label="Frequency"
          value={frequency}
          onChange={setFrequency}
          options={(["monthly", "weekly", "yearly"] as RecurringFrequency[]).map((f) => ({ value: f, label: FREQUENCY_LABEL[f] }))}
        />
      </div>

      {frequency === "weekly" ? (
        <div>
          <label htmlFor="rec-weekday" className={labelClass}>Due every</label>
          <Select
            id="rec-weekday"
            value={dueWeekday}
            onChange={setDueWeekday}
            options={WEEKDAYS.map((d, i) => ({ value: String(i), label: d }))}
          />
          <p className="mt-1 text-xs text-gray-400">
            Each month is posted as one expense: amount × number of {WEEKDAYS[Number(dueWeekday)]}s in that month.
          </p>
        </div>
      ) : (
        <div className={frequency === "yearly" ? "grid grid-cols-[1fr_7rem] gap-3" : ""}>
          {frequency === "yearly" && (
            <div>
              <label htmlFor="rec-month" className={labelClass}>Due month</label>
              <Select
                id="rec-month"
                value={dueMonth}
                onChange={setDueMonth}
                options={MONTH_NAMES.map((m, i) => ({ value: String(i + 1), label: m }))}
              />
            </div>
          )}
          <div>
            <label htmlFor="rec-day" className={labelClass}>Due day</label>
            <input
              id="rec-day"
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      )}
      {errors.dueDay && <p className="-mt-2 text-xs text-rose-500">{errors.dueDay}</p>}

      <div>
        <label htmlFor="rec-account" className={labelClass}>Paid from</label>
        <Select
          id="rec-account"
          value={accountId}
          onChange={setAccountId}
          options={accountOptions}
          placeholder="Select account or card"
        />
        {errors.accountId && <p className={errorClass}>{errors.accountId}</p>}
      </div>

      <div>
        <label htmlFor="rec-note" className={labelClass}>Note (optional)</label>
        <input
          id="rec-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={inputClass}
          placeholder="e.g. Family plan, auto-debit"
        />
      </div>

      <label
        htmlFor="rec-active"
        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-gray-200 px-3.5 py-3 dark:border-gray-800"
      >
        <span>
          <span className="block text-sm font-semibold text-gray-900 dark:text-white">Active</span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">
            Paused bills are excluded from totals and can't be posted.
          </span>
        </span>
        <span className="relative inline-flex shrink-0">
          <input
            id="rec-active"
            type="checkbox"
            role="switch"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="peer sr-only"
          />
          <span className="h-6 w-11 rounded-full bg-gray-200 transition-colors peer-checked:bg-primary-500 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500/40 dark:bg-gray-700" />
          <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
        </span>
      </label>
    </form>
  );

  /* ── Details ── */
  const details =
    subscription &&
    (() => {
      const sub = subscription;
      const pf = paidFrom(sub.accountId);
      const isPosted = sub.lastPosted === selectedMonth;
      const bill = billForMonth(sub, selectedMonth);
      const rows: [string, ReactNode][] = [
        ["Category", sub.category],
        [
          "Due",
          bill.dueDate
            ? `${bill.schedule} · ${format(parseISO(bill.dueDate), "d MMM yyyy")}`
            : bill.schedule,
        ],
        ["Frequency", FREQUENCY_LABEL[sub.frequency] ?? sub.frequency],
        [
          "Paid from",
          pf ? (
            <span key="pf" className="inline-flex items-center gap-2">
              <BankLogo name={pf.bank} size={18} />
              <span>
                {pf.label}
                {pf.isCard && <span className="text-gray-400"> · Credit card</span>}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-3.5 w-3.5" />
              Not set — required to post
            </span>
          ),
        ],
        [
          "Status",
          isPosted ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Posted for {format(parseISO(`${selectedMonth}-01`), "MMMM yyyy")}
            </span>
          ) : !sub.isActive ? (
            <span className="text-gray-500 dark:text-gray-400">Paused — edit to resume</span>
          ) : !bill.isDue ? (
            <span className="text-gray-500 dark:text-gray-400">Not due this month</span>
          ) : (
            <span className="text-gray-600 dark:text-gray-300">Pending</span>
          ),
        ],
        ["Note", sub.note || <span className="text-gray-400">—</span>],
      ];
      return (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <CategoryIllustration category={sub.category} size={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold text-gray-900 dark:text-white">{sub.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{sub.category}</p>
            </div>
            <StatusBadge tone={isPosted ? "success" : "neutral"}>{isPosted ? "Posted" : !sub.isActive ? "Paused" : !bill.isDue ? "Not due" : "Pending"}</StatusBadge>
          </div>
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              {bill.occurrences > 1 ? "This month" : "Amount"}
            </span>
            <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
              {formatCurrency(bill.occurrences > 1 ? bill.amount : sub.amount)}
            </p>
            {bill.occurrences > 1 && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {formatCurrency(sub.amount)} × {bill.occurrences} weeks
              </p>
            )}
          </div>
          {isPosted && (
            <div className="flex items-start gap-2.5 rounded-md bg-gray-50 px-3.5 py-3 text-xs text-gray-600 dark:bg-gray-800/60 dark:text-gray-300">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
              <span>
                Posted bills are locked so they always match the expense that was recorded. To change or remove it,
                delete the "Recurring: {sub.name}" expense in Spending first — the bill becomes editable again.
              </span>
            </div>
          )}
          <DetailList rows={rows} />
        </div>
      );
    })();

  const editActions = (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={handleCancel}
        className={buttonClass("secondary", "lg", "flex-1")}
      >
        {cameFromView ? "Back" : "Cancel"}
      </button>
      <button
        type="submit"
        form="recurring-form"
        disabled={saving}
        className={buttonClass("primary", "lg", "flex-[2]")}
      >
        {subscription ? "Save changes" : "Add recurring bill"}
      </button>
    </div>
  );

  const viewActions =
    subscription &&
    (() => {
      const isPosted = subscription.lastPosted === selectedMonth;
      const canPost = !isPosted && subscription.isActive && billForMonth(subscription, selectedMonth).isDue;
      if (isPosted) {
        return (
          <button
            type="button"
            onClick={onClose}
            className={buttonClass("secondary", "lg", "w-full")}
          >
            Close
          </button>
        );
      }
      return (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleDelete(subscription)}
            aria-label="Delete"
            className={buttonClass("danger-icon", "lg", "shrink-0")}
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsViewing(false)}
            className={buttonClass("secondary", "lg", "flex-1")}
          >
            <Edit2 className="h-4 w-4" />
            Edit
          </button>
          {canPost && (
            <button
              type="button"
              onClick={() => onPost(subscription)}
              className={buttonClass("primary", "lg", "flex-[1.3]")}
            >
              <Zap className="h-4 w-4" />
              Post
            </button>
          )}
        </div>
      );
    })();

  const title = isViewing ? "Recurring bill" : subscription ? "Edit recurring bill" : "Add recurring bill";

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      closeOnEscape
      footer={isViewing ? <div key="view">{viewActions}</div> : <div key="edit">{editActions}</div>}
    >
      {isViewing ? details : form}
    </Drawer>
  );
};
