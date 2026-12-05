import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { CheckCircle2, Edit2, Search, Trash2, Undo2 } from "lucide-react";
import type { Bill } from "../../types/bill";
import type { RecurringFrequency } from "../../types/recurring";
import { useSimpleModeConfig } from "../../hooks/useSimpleModeConfig";
import { useCreditCardStore } from "../../stores/useCreditCardStore";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { useBillStore } from "../../stores/useBillStore";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { billForMonth, MONTH_NAMES, WEEKDAYS } from "../../utils/recurring";
import { AMOUNT_TOLERANCE, billsForMonth, type BillMonth, type BillStatus } from "../../utils/billMatch";
import { formatCurrency } from "../../utils/formatters";
import { plural } from "../../utils/plural";
import { Drawer } from "../common/Drawer";
import { Select } from "../common/Select";
import { SegmentedControl } from "../common/SegmentedControl";
import { DetailList } from "../common/layout";
import { StatusBadge, type BadgeTone } from "../common/StatusBadge";
import { MoneyInput, errorClass, inputClass, labelClass } from "../common/form";
import { Button, buttonClass } from "../common/Button";
import { BankLogo } from "../common/BankLogo";
import {
  CategoryIllustration,
  categoryOptions,
  parseSubCategoryValue,
  subCategoryOptions,
} from "./CategoryIllustration";

export type BillPayload = Omit<Bill, "id" | "createdAt" | "manuallyPaid">;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bill: Bill | null;
  mode?: "view" | "edit";
  onModeChange?: (mode: "view" | "edit") => void;
  month?: string;
  onToggleManual?: (row: BillMonth) => void;
  onSave?: (payload: BillPayload, id?: string) => Promise<void>;
  onDelete?: (bill: Bill) => void;
}

const FREQUENCY_LABEL: Record<RecurringFrequency, string> = { monthly: "Monthly", weekly: "Weekly", yearly: "Yearly" };

const billStatusBadge = (r: BillMonth): { tone: BadgeTone; label: string } => {
  const labels: Record<BillStatus, { tone: BadgeTone; label: string }> = {
    paid: { tone: "success", label: "Paid" },
    "partly-paid": { tone: "warning", label: `${r.matches.length} of ${r.occurrences} found` },
    manual: { tone: "info", label: "Marked paid" },
    upcoming: {
      tone: "neutral",
      label: r.dueDate ? `Due ${format(parseISO(r.dueDate), "d MMM")}` : "Upcoming",
    },
    missing: { tone: "danger", label: "Not found" },
    "not-due": { tone: "neutral", label: "Not due this month" },
    paused: { tone: "neutral", label: "Paused" },
  };
  return labels[r.status];
};

/** View / add / edit a bill to check off each month against imported transactions. */
export const SimpleBillDrawer = ({
  isOpen,
  onClose,
  bill,
  mode = "edit",
  onModeChange,
  month,
  onToggleManual,
  onSave,
  onDelete,
}: Props) => {
  const { config, isLoading: loadingConfig } = useSimpleModeConfig();
  const cards = useCreditCardStore((s) => s.cards);
  const accounts = useAccountsStore((s) => s.accounts);
  const allBills = useBillStore((s) => s.bills);
  const transactions = useSimpleTransactionStore((s) => s.transactions);

  const [internalMode, setInternalMode] = useState<"view" | "edit">(mode);
  useEffect(() => {
    setInternalMode(bill ? mode : "edit");
  }, [mode, bill, isOpen]);

  const activeMode = bill ? (onModeChange ? mode : internalMode) : "edit";
  const isViewing = activeMode === "view" && !!bill;
  const switchMode = (next: "view" | "edit") => {
    if (onModeChange) onModeChange(next);
    else setInternalMode(next);
  };

  const liveBill = useMemo(
    () => (bill ? allBills.find((b) => b.id === bill.id) ?? bill : null),
    [allBills, bill],
  );

  const viewMonth = month || format(new Date(), "yyyy-MM");
  const today = format(new Date(), "yyyy-MM-dd");

  const viewRow = useMemo(() => {
    if (!isViewing || !liveBill) return null;
    const found = billsForMonth(allBills, transactions, viewMonth, today).find(
      (r) => r.bill.id === liveBill.id,
    );
    return (
      found ??
      billsForMonth([liveBill], transactions, viewMonth, today)[0] ??
      null
    );
  }, [isViewing, liveBill, allBills, transactions, viewMonth, today]);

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
  const [isActive, setIsActive] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setName(liveBill?.name ?? "");
    setAmount(liveBill?.amount ?? 0);
    setFrequency(liveBill?.frequency ?? "monthly");
    setDueDay(String(liveBill?.dueDay ?? 1));
    setDueWeekday(String(liveBill?.dueWeekday ?? 1));
    setDueMonth(String(liveBill?.dueMonth ?? 1));
    setKeyword(liveBill?.keyword ?? "");
    setCategory(liveBill?.category ?? "");
    setSubCategory(liveBill?.subCategory ?? "");
    setPaidWith(liveBill?.paidWith ?? "");
    setNote(liveBill?.note ?? "");
    setIsActive(liveBill?.isActive ?? true);
  }, [isOpen, liveBill, activeMode]);

  const categories = useMemo(() => config?.categories ?? {}, [config?.categories]);
  const quickPickOptions = useMemo(
    () => subCategoryOptions(categories, "expense"),
    [categories],
  );
  const quickPick = (value: string) => {
    const pair = parseSubCategoryValue(value);
    if (!pair) return;
    setCategory(pair.category);
    setSubCategory(pair.subCategory);
  };
  const paidWithOptions = useMemo(() => {
    const names = [...new Set([...accounts.map((a) => a.name), ...(config?.banks ?? []), ...cards.map((c) => c.cardName)])];
    return names.map((n) => ({ value: n, label: n, icon: <BankLogo name={cards.find((c) => c.cardName === n)?.bank ?? n} size={18} /> }));
  }, [accounts, cards, config]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSave) return;
    const day = parseInt(dueDay, 10);
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Name is required";
    if (frequency !== "weekly" && (isNaN(day) || day < 1 || day > 31)) next.dueDay = "Due day must be 1–31";
    if (!keyword.trim() && !name.trim() && !category) next.keyword = "Give a keyword or a category to find it by";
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
          category: category || undefined,
          subCategory: category && subCategory ? subCategory : undefined,
          paidWith: paidWith || undefined,
          note: note.trim() || undefined,
          isActive,
        },
        liveBill?.id,
      );
      if (liveBill && onModeChange) switchMode("view");
      else onClose();
    } finally {
      setSaving(false);
    }
  };

  const title = isViewing ? "Bill details" : liveBill ? "Edit bill" : "Add bill";

  const detailsBody =
    isViewing && liveBill && viewRow && (() => {
      const badge = billStatusBadge(viewRow);
      const schedule = billForMonth(liveBill, viewMonth).schedule;
      const canMark = viewRow.isDue && viewRow.status !== "paid";
      const monthName = format(parseISO(`${viewMonth}-01`), "MMMM yyyy");
      const dueText = viewRow.dueDate
        ? `${schedule} · ${format(parseISO(viewRow.dueDate), "d MMM yyyy")}`
        : schedule;
      const detailRows: [string, React.ReactNode][] = [
        ["Frequency", FREQUENCY_LABEL[liveBill.frequency]],
        ["Due", dueText],
        [
          "Status",
          liveBill.isActive === false ? (
            <span key="st" className="text-gray-500 dark:text-gray-400">
              Paused — excluded from totals and alerts
            </span>
          ) : (
            badge.label
          ),
        ],
        [
          "Paid with",
          liveBill.paidWith ? (
            <span key="pw" className="inline-flex items-center gap-2">
              <BankLogo name={liveBill.paidWith} size={18} />
              {liveBill.paidWith}
            </span>
          ) : (
            <span key="pw" className="text-gray-400">Not set</span>
          ),
        ],
        ["Match keyword", liveBill.keyword || liveBill.name],
      ];
      if (liveBill.category) {
        detailRows.push(["Category", liveBill.category]);
        if (liveBill.subCategory) {
          detailRows.push(["Sub category", liveBill.subCategory]);
        }
      }
      if (liveBill.note) {
        detailRows.push(["Note", liveBill.note]);
      }

      return (
        <div className="flex flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <CategoryIllustration category={liveBill.category} type="expense" size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-base font-semibold text-gray-900 dark:text-white">
                    {liveBill.name}
                  </p>
                  <StatusBadge tone={badge.tone} size="sm">
                    {viewRow.status === "paid" && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                    {badge.label}
                  </StatusBadge>
                </div>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {schedule} · {FREQUENCY_LABEL[liveBill.frequency]}
                </p>
              </div>
            </div>
            {liveBill.paidWith && <BankLogo name={liveBill.paidWith} size={32} />}
          </div>

          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              {viewRow.isDue ? `Expected · ${monthName}` : "Expected amount"}
            </span>
            <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white">
              {liveBill.amount > 0
                ? formatCurrency(viewRow.isDue ? viewRow.expected : liveBill.amount)
                : "Any amount"}
            </p>
            {viewRow.occurrences > 1 && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {plural(viewRow.occurrences, "charge")} expected ({formatCurrency(liveBill.amount)} each)
              </p>
            )}
          </div>

          <div className="rounded-lg border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                Activity · {monthName}
              </span>
              {canMark && onToggleManual && (
                <button
                  type="button"
                  onClick={() => onToggleManual(viewRow)}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-white px-2.5 text-xs font-semibold text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-gray-900 dark:text-gray-200 dark:ring-gray-700"
                >
                  {viewRow.status === "manual" ? (
                    <>
                      <Undo2 className="h-3 w-3" />
                      Undo
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Mark paid
                    </>
                  )}
                </button>
              )}
            </div>

            {viewRow.matches.length > 0 ? (
              <ul className="mt-3 divide-y divide-gray-200/70 dark:divide-gray-700/60">
                {viewRow.matches.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-gray-900 dark:text-white">
                        {t.description || t.subCategory || liveBill.name}
                      </p>
                      <p className="text-gray-500 dark:text-gray-400">
                        {format(parseISO(t.date), "d MMM")} ·{" "}
                        {t.fromCC ? t.creditCardName || "Credit card" : t.fromBank}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-gray-900 tabular-nums dark:text-white">
                      {formatCurrency(t.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                {viewRow.status === "manual"
                  ? "Marked paid outside imported statements."
                  : viewRow.isDue
                    ? "No matching transaction found yet for this month."
                    : "Not scheduled for this month."}
              </p>
            )}
          </div>

          <DetailList rows={detailRows} />
        </div>
      );
    })();

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      closeOnEscape
      footer={
        isViewing ? (
          <div className="flex gap-2">
            {liveBill && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(liveBill)}
                aria-label="Delete bill"
                title="Delete bill"
                className={buttonClass("danger-icon", "lg", "shrink-0")}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button type="button" onClick={onClose} className={buttonClass("secondary", "lg", "flex-1")}>
              Close
            </button>
            {onSave && (
              <button
                type="button"
                onClick={() => switchMode("edit")}
                className={buttonClass("primary", "lg", "flex-[2]")}
              >
                <Edit2 className="h-4 w-4" />
                Edit bill
              </button>
            )}
          </div>
        ) : (
          <div className="flex gap-2">
            {liveBill && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(liveBill)}
                aria-label="Delete bill"
                title="Delete bill"
                className={buttonClass("danger-icon", "lg", "shrink-0")}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => (liveBill && mode === "view" ? switchMode("view") : onClose())}
              className={buttonClass("secondary", "lg", "flex-1")}
            >
              Cancel
            </button>
            <Button type="submit" form="simple-bill-form" loading={saving} className="flex-[2]">
              {liveBill ? "Save bill" : "Add bill"}
            </Button>
          </div>
        )
      }
    >
      {isViewing ? (
        detailsBody
      ) : (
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

        <div>
          <label htmlFor="sb-quick-pick" className={labelClass}>Find sub category</label>
          <Select
            id="sb-quick-pick"
            value=""
            onChange={quickPick}
            options={quickPickOptions}
            searchable
            placeholder="Search, e.g. kopi, netflix, kos"
            triggerIcon={<Search className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />}
            disabled={loadingConfig}
          />
          <p className="mt-1 text-xs text-gray-400">Fills both fields below — or pick the category first.</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sb-cat" className={labelClass}>Category</label>
            <Select
              id="sb-cat"
              value={category}
              onChange={(v) => {
                if (v !== category) setSubCategory("");
                setCategory(v);
              }}
              options={categoryOptions(Object.keys(categories), "expense")}
              emptyOption="Any"
              disabled={loadingConfig}
            />
          </div>
          <div>
            <label htmlFor="sb-sub" className={labelClass}>Sub category</label>
            <Select
              id="sb-sub"
              value={subCategory}
              onChange={setSubCategory}
              options={categories[category] ?? []}
              placeholder={category ? "Select" : "Pick category first"}
              emptyOption={category ? "Any" : undefined}
              disabled={!category || loadingConfig}
            />
          </div>
        </div>

        <div>
          <label htmlFor="sb-keyword" className={labelClass}>Match keyword in description</label>
          <input
            id="sb-keyword"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={name.trim() ? `Default: "${name.trim()}"` : "e.g. NETFLIX, pak budi"}
            className={inputClass}
          />
          {errors.keyword && <p className={errorClass}>{errors.keyword}</p>}
          <p className="mt-1 text-xs text-gray-400">
            Matched automatically against imported transactions by keyword or category above.
          </p>
        </div>

        <div>
          <label htmlFor="sb-paid" className={labelClass}>Usually paid with (optional)</label>
          <Select id="sb-paid" value={paidWith} onChange={setPaidWith} options={paidWithOptions} emptyOption="Not set" searchable />
        </div>

        <div>
          <label htmlFor="sb-note" className={labelClass}>Note (optional)</label>
          <input id="sb-note" value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </div>

        <label
          htmlFor="sb-active"
          className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-gray-200 px-3.5 py-3 dark:border-gray-800"
        >
          <span>
            <span className="block text-sm font-semibold text-gray-900 dark:text-white">Active</span>
            <span className="block text-xs text-gray-500 dark:text-gray-400">
              Paused bills stay saved but are excluded from totals and alerts.
            </span>
          </span>
          <span className="relative inline-flex shrink-0">
            <input
              id="sb-active"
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
      )}
    </Drawer>
  );
};
