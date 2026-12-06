import { useNavigate } from "react-router-dom";
import { formatCurrency } from "../../utils/formatters";

interface DashboardMetricGridProps {
  monthName: string;
  monthlyIncome: number;
  monthlyExpenses: number;
  leftOver: number;
  savingsRate: number;
  budgetLimit: number;
  budgetUtilization: number;
  totalCCSpent: number;
  totalCCLimit: number;
  ccUtilization: number;
  nearestCardDaysToDue: number | null;
  investedTotal: number;
  projectedTotal: number;
  investmentGrowth: number;
}

const shortIDR = (n: number) => {
  if (n >= 1_000_000_000) return `Rp ${(n / 1_000_000_000).toFixed(1)} M`;
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1)} jt`;
  if (n >= 1_000) return `Rp ${Math.round(n / 1_000)} rb`;
  return `Rp ${Math.round(n)}`;
};

export const DashboardMetricGrid = ({
  monthName,
  monthlyIncome,
  monthlyExpenses,
  leftOver,
  savingsRate,
  budgetLimit,
  budgetUtilization,
  totalCCSpent,
  totalCCLimit,
  ccUtilization,
  nearestCardDaysToDue,
  investedTotal,
  projectedTotal,
  investmentGrowth,
}: DashboardMetricGridProps) => {
  const navigate = useNavigate();

  const stats = [
    {
      label: `Income in ${monthName}`,
      value: formatCurrency(monthlyIncome),
      valueClass: "text-emerald-600 dark:text-emerald-400",
      lines: [
        monthlyIncome > 0
          ? `${savingsRate.toFixed(0)}% savings rate`
          : "No income set yet",
        leftOver >= 0
          ? `${formatCurrency(leftOver)} net leftover`
          : `${formatCurrency(Math.abs(leftOver))} deficit`,
      ],
      to: "/budget",
    },
    {
      label: "Budget utilization",
      value: budgetLimit > 0 ? `${budgetUtilization.toFixed(1)}%` : "-",
      valueClass:
        budgetUtilization > 100
          ? "text-rose-600 dark:text-rose-400"
          : "text-gray-900 dark:text-white",
      lines: [
        `${formatCurrency(monthlyExpenses)} spent`,
        budgetLimit > 0
          ? `Of ${shortIDR(budgetLimit)} monthly limit`
          : "Set budget in Strategy",
      ],
      to: "/spending",
    },
    {
      label: "Credit card usage",
      value: formatCurrency(totalCCSpent),
      valueClass: "text-purple-600 dark:text-purple-400",
      lines: [
        totalCCLimit > 0
          ? `${ccUtilization.toFixed(1)}% of ${shortIDR(totalCCLimit)} limit`
          : "No credit card configured",
        nearestCardDaysToDue !== null
          ? nearestCardDaysToDue === 0
            ? "Due today"
            : `Next due in ${nearestCardDaysToDue}d`
          : "Manage cards",
      ],
      to: "/credit-card",
    },
    {
      label: "Wealth & investments",
      value: formatCurrency(investedTotal),
      valueClass: "text-primary-600 dark:text-primary-400",
      lines: [
        investmentGrowth > 0
          ? `Contributed over 12 mo · +${investmentGrowth.toFixed(1)}%`
          : "Contributed over 12 mo",
        projectedTotal > 0
          ? `Est. ${shortIDR(projectedTotal)} in 1 yr`
          : "Configure contributions",
      ],
      to: "/investments",
    },
  ];

  return (
    <section
      aria-label="Key financial metrics"
      className="grid grid-cols-1 divide-y divide-gray-100 rounded-lg border border-gray-100 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-900"
    >
      {stats.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => navigate(item.to)}
          className="flex flex-col gap-1 p-5 text-left transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-800/40"
        >
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
            {item.label}
          </span>
          <span
            className={`text-2xl font-bold tracking-tight tabular-nums ${item.valueClass}`}
          >
            {item.value}
          </span>
          {item.lines.map((line) => (
            <span
              key={line}
              className="text-xs text-gray-500 dark:text-gray-400"
            >
              {line}
            </span>
          ))}
        </button>
      ))}
    </section>
  );
};
