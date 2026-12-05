import { useEffect, useMemo, useState } from "react";
import { Account } from "../../types/account";
import { FreelanceAllocation, FreelanceIncome } from "../../types/freelance";
import { Drawer } from "../common/Drawer";
import { Select, SelectOption } from "../common/Select";
import { BankLogo } from "../common/BankLogo";
import { formatCurrency } from "../../utils/formatters";
import { toast } from "../common/Toast";
import { CATEGORY_BADGE_STYLES } from "./IncomeStreamDrawer";
import { Button, buttonClass } from "../common/Button";
import { useSubmitting } from "../../hooks/useSubmitting";

interface AllocateIncomeDrawerProps {
  income: FreelanceIncome | null;
  accounts: Account[];
  onClose: () => void;
  onConfirm: (
    incomeId: string,
    allocations: FreelanceAllocation[],
  ) => Promise<void>;
}

export const AllocateIncomeDrawer = ({
  income,
  accounts,
  onClose,
  onConfirm,
}: AllocateIncomeDrawerProps) => {
  const defaultTargets = useMemo(() => {
    const savingsAcc =
      accounts.find((a) => a.purpose === "emergency_fund")?.id ||
      accounts.find((a) => a.purpose === "salary_savings")?.id ||
      accounts[0]?.id ||
      "acc_001";
    const spendingAcc =
      accounts.find((a) => a.purpose === "daily_spending")?.id ||
      accounts[0]?.id ||
      "acc_005";
    const investAcc =
      accounts.find((a) => a.purpose === "investment")?.id ||
      accounts[0]?.id ||
      "acc_006";
    return { savings: savingsAcc, spending: spendingAcc, investment: investAcc };
  }, [accounts]);

  const [percentages, setPercentages] = useState({
    savings: 60,
    spending: 20,
    investment: 20,
  });
  const [targets, setTargets] = useState(defaultTargets);

  useEffect(() => {
    if (income) {
      setPercentages({ savings: 60, spending: 20, investment: 20 });
      setTargets(defaultTargets);
    }
  }, [income, defaultTargets]);

  const accountOptions: SelectOption[] = useMemo(
    () =>
      accounts.map((acc) => ({
        value: acc.id,
        label: `${acc.bank} · ${acc.name}`,
        icon: <BankLogo name={acc.bank} size={16} />,
      })),
    [accounts],
  );

  const { busy, submit } = useSubmitting();

  // Keep the drawer mounted (closed) so it can slide in/out.
  if (!income) return <Drawer isOpen={false} onClose={onClose} title="Allocate income split">{null}</Drawer>;

  const totalPct =
    percentages.savings + percentages.spending + percentages.investment;
  const isValid = totalPct === 100;

  const rows: {
    key: "savings" | "spending" | "investment";
    label: string;
    accent: string;
  }[] = [
    { key: "savings", label: "Savings", accent: "text-emerald-600 dark:text-emerald-400" },
    { key: "spending", label: "Spending", accent: "text-amber-600 dark:text-amber-400" },
    { key: "investment", label: "Investment", accent: "text-primary-600 dark:text-primary-400" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;

    const allocations: FreelanceAllocation[] = [
      {
        id: crypto.randomUUID(),
        category: "savings",
        amount: Math.round((income.amount * percentages.savings) / 100),
        toAccount: targets.savings,
        isCompleted: true,
      },
      {
        id: crypto.randomUUID(),
        category: "spending",
        amount: Math.round((income.amount * percentages.spending) / 100),
        toAccount: targets.spending,
        isCompleted: true,
      },
      {
        id: crypto.randomUUID(),
        category: "investment",
        amount: Math.round((income.amount * percentages.investment) / 100),
        toAccount: targets.investment,
        isCompleted: true,
      },
    ];

    try {
      await onConfirm(income.id, allocations);
      toast.success(
        "Income allocated",
        `${income.client} · ${formatCurrency(income.amount)} split`,
      );
      onClose();
    } catch {
      toast.error("Couldn't allocate income", "Please try again.");
    }
  };

  return (
    <Drawer
      isOpen={!!income}
      onClose={onClose}
      closeOnEscape
      title="Allocate income split"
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
            form="allocate-income-form"
            disabled={!isValid}
            loading={busy}
            className="flex-[2]"
          >
            Confirm split
          </Button>
        </div>
      }
    >
      <form
        id="allocate-income-form"
        onSubmit={submit(handleSubmit)}
        className="flex flex-col gap-5"
      >
        <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_BADGE_STYLES[income.category]}`}
              >
                {income.category}
              </span>
              <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                {income.client}
              </p>
            </div>
            <p className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">
              {income.project}
            </p>
          </div>
          <p className="shrink-0 text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatCurrency(income.amount)}
          </p>
        </div>

        <div className="space-y-4">
          {rows.map((row) => {
            const pct = percentages[row.key];
            const splitAmount = Math.round((income.amount * pct) / 100);
            return (
              <div
                key={row.key}
                className="flex flex-col gap-2.5 rounded-lg border border-gray-100 p-3.5 dark:border-gray-800"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-semibold ${row.accent}`}>
                      {row.label}
                    </span>
                    <div className="inline-flex items-center rounded-md border border-gray-200 bg-white px-2 py-0.5 dark:border-gray-700 dark:bg-gray-900">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`${row.label} percentage`}
                        value={pct}
                        onChange={(e) => {
                          const val = Math.max(
                            0,
                            Math.min(100, parseInt(e.target.value, 10) || 0),
                          );
                          setPercentages((prev) => ({
                            ...prev,
                            [row.key]: val,
                          }));
                        }}
                        className="w-10 bg-transparent text-right text-xs font-semibold text-gray-900 outline-none dark:text-white"
                      />
                      <span className="ml-0.5 text-xs text-gray-400">%</span>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                    {formatCurrency(splitAmount)}
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={100}
                  aria-label={`${row.label} slider`}
                  value={pct}
                  onChange={(e) =>
                    setPercentages((prev) => ({
                      ...prev,
                      [row.key]: parseInt(e.target.value, 10),
                    }))
                  }
                  className="w-full cursor-pointer accent-primary-500"
                />

                {accountOptions.length > 0 && (
                  <Select
                    size="sm"
                    aria-label={`${row.label} target account`}
                    value={targets[row.key]}
                    onChange={(val) =>
                      setTargets((prev) => ({ ...prev, [row.key]: val }))
                    }
                    options={accountOptions}
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between rounded-md bg-gray-50 px-3.5 py-2.5 text-sm dark:bg-gray-800/60">
          <span className="text-gray-500 dark:text-gray-400">Total split</span>
          <span
            className={`font-bold tabular-nums ${
              isValid
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {totalPct}% {isValid ? "· Ready" : "(must equal 100%)"}
          </span>
        </div>
      </form>
    </Drawer>
  );
};
