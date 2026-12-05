import { useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import type { Bill } from "../../types/bill";
import type { RecurringFrequency } from "../../types/recurring";
import { useSimpleModeConfig } from "../../hooks/useSimpleModeConfig";
import { useCreditCardStore } from "../../stores/useCreditCardStore";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { MONTH_NAMES, WEEKDAYS } from "../../utils/recurring";
import { AMOUNT_TOLERANCE } from "../../utils/billMatch";
import { Drawer } from "../common/Drawer";
import { Select } from "../common/Select";
import { SegmentedControl } from "../common/SegmentedControl";
import { MoneyInput, errorClass, inputClass, labelClass } from "../common/form";
import { Button, buttonClass } from "../common/Button";
import { BankLogo } from "../common/BankLogo";

export type BillPayload = Omit<Bill, "id" | "createdAt" | "manuallyPaid">;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bill: Bill | null;
  onSave: (payload: BillPayload, id?: string) => Promise<void>;
  onDelete?: (bill: Bill) => void;
}

const FREQUENCY_LABEL: Record<RecurringFrequency, string> = { monthly: "Monthly", weekly: "Weekly", yearly: "Yearly" };

/** Add / edit a bill to check off each month against imported transactions. */
export const SimpleBillDrawer = ({ isOpen, onClose, bill, onSave, onDelete }: Props) => {
  const { config } = useSimpleModeConfig();
  const cards = useCreditCardStore((s) => s.cards);
  const accounts = useAccountsStore((s) => s.accounts);

  const [name, setName] = useState("");
  const [amount, setAmount] = useState(0);
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [dueDay, setDueDay] = useState("1");
  const [dueWeekday, setDueWeekday] = useState("1");
  const [dueMonth, setDueMonth] = useState("1");
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [paidWith, setPaidWith] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setName(bill?.name ?? "");
    setAmount(bill?.amount ?? 0);
    setFrequency(bill?.frequency ?? "monthly");
    setDueDay(String(bill?.dueDay ?? 1));
    setDueWeekday(String(bill?.dueWeekday ?? 1));
    setDueMonth(String(bill?.dueMonth ?? 1));
    setKeyword(bill?.keyword ?? "");
    setCategory(bill?.category ?? "");
    setSubCategory(bill?.subCategory ?? "");
    setPaidWith(bill?.paidWith ?? "");
    setNote(bill?.note ?? "");
  }, [isOpen, bill]);

  const categories = config?.categories ?? {};
  const paidWithOptions = useMemo(() => {
    const names = [...new Set([...accounts.map((a) => a.name), ...(config?.banks ?? []), ...cards.map((c) => c.cardName)])];
    return names.map((n) => ({ value: n, label: n, icon: <BankLogo name={cards.find((c) => c.cardName === n)?.bank ?? n} size={18} /> }));
  }, [accounts, cards, config]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const day = parseInt(dueDay, 10);
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Name is required";
    if (frequency !== "weekly" && (isNaN(day) || day < 1 || day > 31)) next.dueDay = "Due day must be 1–31";
    if (!keyword.trim() && !name.trim() && !(category && subCategory)) next.keyword = "Give a keyword or a category to find it by";
    if (Object.keys(next).length) return setErrors(next);
    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          amount,
          frequency,
          dueDay: frequency === "weekly" ? 1 : day,
          dueWeekday: frequency === "weekly" ? Number(dueWeekday) : undefined,
          dueMonth: frequency === "yearly" ? Number(dueMonth) : undefined,
          keyword: keyword.trim(),
          category: category && subCategory ? category : undefined,
          subCategory: category && subCategory ? subCategory : undefined,
          paidWith: paidWith || undefined,
          note: note.trim() || undefined,
        },
        bill?.id,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={bill ? "Edit bill" : "Add bill"}
      closeOnEscape
      footer={
        <div className="flex gap-2">
          {bill && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(bill)}
              aria-label="Delete bill"
              title="Delete bill"
              className={buttonClass("danger-icon", "lg", "shrink-0")}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={onClose} className={buttonClass("secondary", "lg", "flex-1")}>
            Cancel
          </button>
          <Button type="submit" form="simple-bill-form" loading={saving} className="flex-[2]">
            {bill ? "Save bill" : "Add bill"}
          </Button>
        </div>
      }
    >
      <form id="simple-bill-form" onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="sb-name" className={labelClass}>Name</label>
          <input id="sb-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Netflix, Kos, PLN" className={inputClass} autoFocus />
          {errors.name && <p className={errorClass}>{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="sb-amount" className={labelClass}>Expected amount</label>
          <MoneyInput id="sb-amount" value={amount} onChange={setAmount} />
          <p className="mt-1 text-xs text-gray-400">
            Charges within ±{Math.round(AMOUNT_TOLERANCE * 100)}% count. Leave 0 when the amount changes every month.
          </p>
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
            <label htmlFor="sb-weekday" className={labelClass}>Due every</label>
            <Select id="sb-weekday" value={dueWeekday} onChange={setDueWeekday} options={WEEKDAYS.map((d, i) => ({ value: String(i), label: d }))} />
          </div>
        ) : (
          <div className={frequency === "yearly" ? "grid grid-cols-[1fr_7rem] gap-3" : ""}>
            {frequency === "yearly" && (
              <div>
                <label htmlFor="sb-month" className={labelClass}>Due month</label>
                <Select id="sb-month" value={dueMonth} onChange={setDueMonth} options={MONTH_NAMES.map((m, i) => ({ value: String(i + 1), label: m }))} />
              </div>
            )}
            <div>
              <label htmlFor="sb-day" className={labelClass}>Due day</label>
              <input id="sb-day" type="number" inputMode="numeric" min={1} max={31} value={dueDay} onChange={(e) => setDueDay(e.target.value)} className={inputClass} />
            </div>
          </div>
        )}
        {errors.dueDay && <p className="-mt-2 text-xs text-rose-500">{errors.dueDay}</p>}

        <div className="rounded-lg border border-gray-100 p-4 dark:border-gray-800">
          <p className="text-sm font-medium text-gray-900 dark:text-white">How to find it in your transactions</p>
          <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">Matched against each month's imported transactions. Either one is enough.</p>
          <label htmlFor="sb-keyword" className={labelClass}>Words in the description</label>
          <input
            id="sb-keyword"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={name.trim() ? `Default: "${name.trim()}"` : "e.g. NETFLIX, pak budi"}
            className={inputClass}
          />
          {errors.keyword && <p className={errorClass}>{errors.keyword}</p>}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sb-cat" className={labelClass}>Or category</label>
              <Select
                id="sb-cat"
                value={category}
                onChange={(v) => {
                  setCategory(v);
                  setSubCategory("");
                }}
                options={Object.keys(categories).map((c) => ({ value: c, label: c }))}
                emptyOption="Any"
                searchable
              />
            </div>
            <div>
              <label htmlFor="sb-sub" className={labelClass}>Sub category</label>
              <Select
                id="sb-sub"
                value={subCategory}
                onChange={setSubCategory}
                options={(categories[category] ?? []).map((s) => ({ value: s, label: s }))}
                emptyOption="Any"
                disabled={!category}
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="sb-paid" className={labelClass}>Usually paid with (optional)</label>
          <Select id="sb-paid" value={paidWith} onChange={setPaidWith} options={paidWithOptions} emptyOption="Not set" searchable />
        </div>

        <div>
          <label htmlFor="sb-note" className={labelClass}>Note (optional)</label>
          <input id="sb-note" value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </div>
      </form>
    </Drawer>
  );
};
