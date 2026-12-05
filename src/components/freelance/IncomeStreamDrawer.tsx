import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { CheckCircle2, Clock, Trash2, Zap } from "lucide-react";
import { Account } from "../../types/account";
import { FreelanceIncome } from "../../types/freelance";
import { Select, SelectOption } from "../common/Select";
import { DatePicker } from "../common/DatePicker";
import { BankLogo } from "../common/BankLogo";
import { confirmDialog } from "../common/ConfirmDialog";
import { toast } from "../common/Toast";
import { formatCurrency } from "../../utils/formatters";
import { Drawer } from "../common/Drawer";
import { DetailList } from "../common/layout";
import { MoneyInput, errorClass, inputClass, labelClass } from "../common/form";
import { Button, buttonClass } from "../common/Button";
import { StatusBadge } from "../common/StatusBadge";
import { useSubmitting } from "../../hooks/useSubmitting";

export const INCOME_STREAM_CATEGORIES: FreelanceIncome["category"][] = [
  "Freelance",
  "Bonus",
  "THR",
  "Other",
];

export const CATEGORY_BADGE_STYLES: Record<
  FreelanceIncome["category"],
  string
> = {
  Freelance:
    "bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300",
  Bonus:
    "bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-300",
  THR: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  Other: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
};

interface IncomeStreamDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  viewingIncome: FreelanceIncome | null;
  accounts: Account[];
  onAdd: (income: FreelanceIncome) => Promise<void>;
  onDelete: (income: FreelanceIncome) => Promise<void>;
  onAllocate: (income: FreelanceIncome) => void;
}

export const IncomeStreamDrawer = ({
  isOpen,
  onClose,
  viewingIncome,
  accounts,
  onAdd,
  onDelete,
  onAllocate,
}: IncomeStreamDrawerProps) => {
  const todayISO = new Date().toISOString().split("T")[0];
  const defaultAccountId = useMemo(
    () =>
      accounts.find((a) => a.purpose === "freelance")?.id ||
      accounts[0]?.id ||
      "",
    [accounts],
  );

  const [category, setCategory] =
    useState<FreelanceIncome["category"]>("Freelance");
  const [date, setDate] = useState(todayISO);
  const [toAccount, setToAccount] = useState("");
  const [client, setClient] = useState("");
  const [project, setProject] = useState("");
  const [amount, setAmount] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      return;
    }
    setErrors({});
    if (!viewingIncome) {
      setCategory("Freelance");
      setDate(todayISO);
      setToAccount(defaultAccountId);
      setClient("");
      setProject("");
      setAmount(0);
    }
  }, [isOpen, viewingIncome, defaultAccountId, todayISO]);

  const accountOptions: SelectOption[] = useMemo(
    () =>
      accounts.map((acc) => ({
        value: acc.id,
        label: `${acc.bank} · ${acc.name}`,
        icon: <BankLogo name={acc.bank} size={18} />,
      })),
    [accounts],
  );

  const resolveAccount = (id: string) => accounts.find((a) => a.id === id);

  const { busy, submit } = useSubmitting();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!amount || amount <= 0) nextErrors.amount = "Amount must be greater than 0";
    if (!client.trim()) nextErrors.client = "Source name is required";
    if (!project.trim()) nextErrors.project = "Note or project is required";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const newIncome: FreelanceIncome = {
      id: crypto.randomUUID(),
      date,
      category,
      client: client.trim(),
      project: project.trim(),
      amount,
      receivedAt: new Date().toISOString(),
      toAccount: toAccount || defaultAccountId || "acc_004",
      allocations: [],
      status: "pending",
    };

    try {
      await onAdd(newIncome);
      toast.success(
        "Income stream logged",
        `${client.trim()} · ${formatCurrency(amount)}`,
      );
      onClose();
    } catch {
      toast.error("Couldn't log income", "Please try again.");
    }
  };

  const isViewing = !!viewingIncome;
  const title = isViewing ? "Income details" : "Add income stream";

  const details =
    viewingIncome &&
    (() => {
      const inc = viewingIncome;
      const depositAcc = resolveAccount(inc.toAccount);
      const isAllocated =
        inc.status === "allocated" || inc.status === "completed";

      let formattedDate = inc.date;
      try {
        formattedDate = format(parseISO(inc.date), "EEEE, d MMMM yyyy");
      } catch {
        // Keep raw string fallback
      }

      const rows: [string, React.ReactNode][] = [
        ["Date received", formattedDate],
        [
          "Category",
          <span
            key="cat"
            className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${CATEGORY_BADGE_STYLES[inc.category]}`}
          >
            {inc.category}
          </span>,
        ],
        ["Source / client", inc.client],
        ["Note / project", inc.project],
        [
          "Deposited to",
          depositAcc ? (
            <span key="acc" className="inline-flex items-center gap-2">
              <BankLogo name={depositAcc.bank} size={18} />
              <span>
                {depositAcc.bank} · {depositAcc.name}
              </span>
            </span>
          ) : (
            <span className="text-gray-400">Default account</span>
          ),
        ],
      ];

      return (
        <div className="flex flex-col gap-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-semibold text-gray-900 dark:text-white">
                {inc.client}
              </p>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                {inc.project}
              </p>
            </div>
            <StatusBadge
              tone={isAllocated ? "success" : "warning"}
              icon={isAllocated ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
            >
              {isAllocated ? "Allocated" : "Pending"}
            </StatusBadge>
          </div>

          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Amount received
            </span>
            <p className="mt-1 text-3xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
              +{formatCurrency(inc.amount)}
            </p>
          </div>

          {isAllocated && inc.allocations.length > 0 && (
            <div className="rounded-lg border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40">
              <p className="mb-3 text-xs font-semibold text-gray-700 dark:text-gray-300">
                Allocation breakdown
              </p>
              <ul className="space-y-2.5">
                {inc.allocations.map((alloc) => {
                  const targetAcc = resolveAccount(alloc.toAccount);
                  const pct =
                    inc.amount > 0
                      ? Math.round((alloc.amount / inc.amount) * 100)
                      : 0;
                  return (
                    <li
                      key={alloc.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {targetAcc && <BankLogo name={targetAcc.bank} size={18} />}
                        <div className="min-w-0">
                          <p className="truncate font-medium capitalize text-gray-900 dark:text-white">
                            {alloc.category}
                          </p>
                          {targetAcc && (
                            <p className="truncate text-[11px] text-gray-400">
                              {targetAcc.name}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {formatCurrency(alloc.amount)}
                        </p>
                        <p className="text-[11px] text-gray-400">{pct}%</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <DetailList rows={rows} />
        </div>
      );
    })();

  const form = (
    <form
      id="income-stream-form"
      onSubmit={submit(handleSubmit)}
      className="flex flex-col gap-4"
    >
      <div>
        <label htmlFor="inc-amount" className={labelClass}>
          Amount
        </label>
        <MoneyInput id="inc-amount" value={amount} onChange={setAmount} size="lg" autoFocus={isOpen} />
        {errors.amount && <p className={errorClass}>{errors.amount}</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="inc-category" className={labelClass}>
            Category
          </label>
          <Select
            id="inc-category"
            value={category}
            onChange={(val) =>
              setCategory(val as FreelanceIncome["category"])
            }
            options={INCOME_STREAM_CATEGORIES}
            searchable={false}
          />
        </div>
        <div>
          <label htmlFor="inc-date" className={labelClass}>
            Date received
          </label>
          <DatePicker id="inc-date" value={date} onChange={setDate} />
        </div>
      </div>

      {accountOptions.length > 0 && (
        <div>
          <label htmlFor="inc-account" className={labelClass}>
            Deposited to
          </label>
          <Select
            id="inc-account"
            value={toAccount}
            onChange={setToAccount}
            options={accountOptions}
            placeholder="Select receiving account"
          />
        </div>
      )}

      <div>
        <label htmlFor="inc-client" className={labelClass}>
          Source / client
        </label>
        <input
          id="inc-client"
          type="text"
          value={client}
          onChange={(e) => setClient(e.target.value)}
          className={inputClass}
          placeholder="e.g. Acme Studio, Company THR"
        />
        {errors.client && <p className={errorClass}>{errors.client}</p>}
      </div>

      <div>
        <label htmlFor="inc-project" className={labelClass}>
          Note / project
        </label>
        <input
          id="inc-project"
          type="text"
          value={project}
          onChange={(e) => setProject(e.target.value)}
          className={inputClass}
          placeholder="e.g. Design sprint, Q4 bonus"
        />
        {errors.project && <p className={errorClass}>{errors.project}</p>}
      </div>
    </form>
  );

  const viewActions = viewingIncome && (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={async () => {
          const ok = await confirmDialog({
            title: "Delete this income entry?",
            description: `${viewingIncome.client} (${formatCurrency(viewingIncome.amount)}) will be removed and monthly budget totals updated.`,
          });
          if (!ok) return;
          try {
            await onDelete(viewingIncome);
            toast.success("Income deleted", viewingIncome.client);
            onClose();
          } catch {
            toast.error("Couldn't delete income", "Please try again.");
          }
        }}
        aria-label="Delete"
        className={buttonClass("danger-icon", "lg", "shrink-0")}
      >
        <Trash2 className="h-4 w-4" />
      </button>
      {viewingIncome.status === "pending" ? (
        <button
          type="button"
          onClick={() => onAllocate(viewingIncome)}
          className={buttonClass("primary", "lg", "flex-1")}
        >
          <Zap className="h-4 w-4" />
          Allocate split
        </button>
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

  const addActions = (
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
        form="income-stream-form"
        loading={busy}
        className="flex-[2]"
      >
        Save income
      </Button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      footer={isViewing ? <div key="view">{viewActions}</div> : <div key="add">{addActions}</div>}
    >
      {isViewing ? details : form}
    </Drawer>
  );
};
