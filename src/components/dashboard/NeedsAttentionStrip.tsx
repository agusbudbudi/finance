import { AlertTriangle, ArrowRight, Bell, CheckSquare, CreditCard, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { formatCurrency } from "../../utils/formatters";

interface NeedsAttentionStripProps {
  overBudgetCount: number;
  overBudgetTopLabel?: string;
  overBudgetTopExcess?: number;
  pendingAllocationsCount: number;
  pendingAllocationsTotal: number;
  unpostedBillsCount: number;
  billsDueTotal: number;
  urgentCard?: { name: string; daysToDue: number; spent: number } | null;
  pendingFreelanceCount: number;
}

export const NeedsAttentionStrip = ({
  overBudgetCount,
  overBudgetTopLabel,
  overBudgetTopExcess = 0,
  pendingAllocationsCount,
  pendingAllocationsTotal,
  unpostedBillsCount,
  billsDueTotal,
  urgentCard,
  pendingFreelanceCount,
}: NeedsAttentionStripProps) => {
  const navigate = useNavigate();

  const items: {
    id: string;
    icon: typeof AlertTriangle;
    tone: "rose" | "amber" | "purple" | "blue";
    title: string;
    detail: string;
    to: string;
  }[] = [];

  if (overBudgetCount > 0) {
    items.push({
      id: "over-budget",
      icon: AlertTriangle,
      tone: "rose",
      title:
        overBudgetCount === 1 && overBudgetTopLabel
          ? `${overBudgetTopLabel} over budget`
          : `${overBudgetCount} categories over budget`,
      detail:
        overBudgetCount === 1
          ? `Over by ${formatCurrency(overBudgetTopExcess)}`
          : "Review limits in Budget",
      to: "/budget",
    });
  }

  if (urgentCard && urgentCard.daysToDue <= 7 && urgentCard.spent > 0) {
    items.push({
      id: "cc-due",
      icon: CreditCard,
      tone: "purple",
      title: `${urgentCard.name} due ${urgentCard.daysToDue === 0 ? "today" : `in ${urgentCard.daysToDue}d`}`,
      detail: `${formatCurrency(urgentCard.spent)} current balance`,
      to: "/credit-card",
    });
  }

  if (unpostedBillsCount > 0) {
    items.push({
      id: "bills",
      icon: Bell,
      tone: "amber",
      title: `${unpostedBillsCount} ${unpostedBillsCount === 1 ? "bill" : "bills"} pending post`,
      detail: `${formatCurrency(billsDueTotal)} scheduled`,
      to: "/bills",
    });
  }

  if (pendingAllocationsCount > 0) {
    items.push({
      id: "allocations",
      icon: CheckSquare,
      tone: "blue",
      title: `${pendingAllocationsCount} ${pendingAllocationsCount === 1 ? "allocation" : "allocations"} to transfer`,
      detail: `${formatCurrency(pendingAllocationsTotal)} remaining`,
      to: "/budget",
    });
  }

  if (pendingFreelanceCount > 0 && items.length < 4) {
    items.push({
      id: "freelance",
      icon: Wallet,
      tone: "amber",
      title: `${pendingFreelanceCount} side income unallocated`,
      detail: "Split into savings & spending",
      to: "/income",
    });
  }

  if (items.length === 0) return null;

  const toneStyles = {
    rose: "border-rose-200/80 bg-rose-50/70 text-rose-700 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/50",
    amber:
      "border-amber-200/80 bg-amber-50/70 text-amber-800 hover:bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50",
    purple:
      "border-purple-200/80 bg-purple-50/70 text-purple-700 hover:bg-purple-50 dark:border-purple-900/50 dark:bg-purple-950/30 dark:text-purple-300 dark:hover:bg-purple-950/50",
    blue: "border-primary-200/80 bg-primary-50/70 text-primary-700 hover:bg-primary-50 dark:border-primary-900/50 dark:bg-primary-950/30 dark:text-primary-300 dark:hover:bg-primary-950/50",
  };

  return (
    <section aria-label="Needs attention" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
      {items.slice(0, 4).map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate(item.to)}
            className={`group flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${toneStyles[item.tone]}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{item.title}</p>
              <p className="truncate text-[11px] opacity-80">{item.detail}</p>
            </div>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
          </button>
        );
      })}
    </section>
  );
};

