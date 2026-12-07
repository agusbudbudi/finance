import { Link } from "react-router-dom";
import { Calendar, ShieldCheck, TrendingUp } from "lucide-react";
import { LiquidAssetsArt } from "../dashboard/HeroArt";
import { formatCurrency } from "../../utils/formatters";
import { plural } from "../../utils/plural";

interface OverTimePositionCardProps {
  totalBalance: number;
  /** Liquid assets now minus last month end, over accounts known in both; null without history. */
  liquidChange: number | null;
  liquidChangePct: number | null;
  liquidLastMonth: number;
  knownAccountsCount: number;
  totalAccountsCount: number;
  totalCardDebt: number;
  totalCCLimit: number;
  ccUtilization: number;
  nearestCardDueDays: number | null;
  netWorth: number;
  emergencyBalance: number;
  emergencyAccountsCount: number;
  emergencyRunwayMonths: number | null;
  avgMonthlySpend: number;
  daysToPayday: number | null;
  salaryDay: number | null;
  investedTotal: number;
  projectedTotal: number;
  investmentGrowth: number;
  monthlyInvestmentContribution: number;
  estimatedAnnualReturn: number;
  horizonMonths?: number;
  hasTrackedPortfolio?: boolean;
}

const shortIDR = (n: number) => {
  if (n >= 1_000_000_000) return `Rp ${(n / 1_000_000_000).toFixed(1)} M`;
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1)} jt`;
  if (n >= 1_000) return `Rp ${Math.round(n / 1_000)} rb`;
  return `Rp ${Math.round(n)}`;
};

export const OverTimePositionCard = ({
  totalBalance,
  liquidChange,
  liquidChangePct,
  liquidLastMonth,
  knownAccountsCount,
  totalAccountsCount,
  totalCardDebt,
  totalCCLimit,
  ccUtilization,
  nearestCardDueDays,
  netWorth,
  emergencyBalance,
  emergencyAccountsCount,
  emergencyRunwayMonths,
  avgMonthlySpend,
  daysToPayday,
  salaryDay,
  investedTotal,
  projectedTotal,
  investmentGrowth,
  monthlyInvestmentContribution,
  estimatedAnnualReturn,
  horizonMonths = 12,
  hasTrackedPortfolio = false,
}: OverTimePositionCardProps) => {
  const horizonLabel = horizonMonths % 12 === 0 ? `${horizonMonths / 12} yr` : `${horizonMonths} mo`;
  return (
    <div className="flex flex-col gap-5">
      {/* Primary Liquid Assets + Emergency Runway Card */}
      <section
        aria-label="Total liquid assets and financial position"
        className="rounded-2xl border border-gray-100 bg-white p-2.5 dark:border-gray-800 dark:bg-gray-900"
      >
        {/* Inset panel: blue fading to transparent, framed by the white card (same as the landing page) */}
        <div className="grid grid-cols-1 gap-6 rounded-lg bg-linear-to-b from-primary-100/80 to-transparent p-5 md:grid-cols-2 md:gap-8 md:p-6 dark:from-primary-900/30">
          {/* Left: Total Liquid Assets, Card Debt & Net Worth */}
          <div className="flex items-start gap-3.5">
            <LiquidAssetsArt size={52} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  Total liquid assets
                </span>
                <Link
                  to="/simple/accounts"
                  className="text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
                >
                  {plural(totalAccountsCount, "account")} →
                </Link>
              </div>
              <p className="mt-0.5 text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
                {formatCurrency(Math.round(totalBalance))}
              </p>
              <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                {knownAccountsCount < totalAccountsCount &&
                  `${knownAccountsCount}/${totalAccountsCount} anchored · `}
                Net after credit cards{" "}
                <strong
                  className={`font-semibold tabular-nums ${
                    netWorth < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-gray-900 dark:text-white"
                  }`}
                >
                  {netWorth < 0 ? "− " : ""}
                  {formatCurrency(Math.abs(Math.round(netWorth)))}
                </strong>
                {totalCardDebt > 0 && (
                  <span className="text-purple-600 dark:text-purple-400">
                    {" "}
                    ({formatCurrency(Math.round(totalCardDebt))} card debt)
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Right: Emergency Fund Runway & Payday */}
          <div className="flex flex-col justify-between gap-3 border-t border-gray-100 pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0 dark:border-gray-800">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Emergency fund
                  </p>
                  {emergencyAccountsCount > 0 ? (
                    <p className="truncate text-lg font-bold text-gray-900 tabular-nums dark:text-white">
                      {formatCurrency(Math.round(emergencyBalance))}
                    </p>
                  ) : (
                    <Link
                      to="/simple/accounts"
                      className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
                    >
                      Tag an account as emergency fund →
                    </Link>
                  )}
                </div>
              </div>

              {emergencyAccountsCount > 0 && (
                <div className="shrink-0 text-right">
                  <p className="text-xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {emergencyRunwayMonths !== null
                      ? `${emergencyRunwayMonths.toFixed(1)} mo`
                      : "-"}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {avgMonthlySpend > 0
                      ? `At ${shortIDR(avgMonthlySpend)}/mo avg`
                      : "Need spend history"}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md bg-gray-50 px-3.5 py-2.5 text-xs dark:bg-gray-800/60">
              <span className="inline-flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                <Calendar className="h-3.5 w-3.5 text-primary-500" />
                Next payday
              </span>
              {daysToPayday !== null && salaryDay ? (
                <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
                  {daysToPayday === 0 ? "Today" : `In ${daysToPayday} days`} · Day {salaryDay}
                </span>
              ) : (
                <span className="text-gray-400">Set salary day in account menu</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Over Time KPI Strip (Liquidity, Card Debt, Emergency, Wealth & Investments) */}
      <section
        aria-label="Over time key metrics"
        className="grid grid-cols-1 divide-y divide-gray-100 rounded-lg border border-gray-100 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-900"
      >
        {/* Change this month: the headline above is the level, this is the movement */}
        <Link
          to="/simple/accounts"
          className="flex flex-col gap-1 p-5 text-left transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-800/40"
        >
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Change this month</span>
          <span
            className={`text-2xl font-bold tracking-tight tabular-nums ${
              liquidChange === null
                ? "text-gray-400"
                : liquidChange < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {liquidChange === null
              ? "-"
              : `${liquidChange < 0 ? "− " : "+"}${formatCurrency(Math.abs(Math.round(liquidChange)))}`}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {liquidChange === null
              ? "Needs last month's balance"
              : `Liquid assets vs ${shortIDR(liquidLastMonth)} last month end`}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {liquidChangePct !== null
              ? `${liquidChangePct >= 0 ? "+" : ""}${liquidChangePct.toFixed(1)}% month to date`
              : "Month to date"}
          </span>
        </Link>

        <Link
          to="/simple/credit-card"
          className="flex flex-col gap-1 p-5 text-left transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-800/40"
        >
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
            Credit card usage
          </span>
          <span className="text-2xl font-bold tracking-tight text-purple-600 tabular-nums dark:text-purple-400">
            {formatCurrency(Math.round(totalCardDebt))}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {totalCCLimit > 0
              ? `${ccUtilization.toFixed(1)}% of ${shortIDR(totalCCLimit)} limit`
              : "No credit card configured"}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {nearestCardDueDays !== null
              ? nearestCardDueDays < 0
                ? `${Math.abs(nearestCardDueDays)}d overdue`
                : nearestCardDueDays === 0
                  ? "Next due today"
                  : `Next due in ${nearestCardDueDays}d`
              : "Manage cards"}
          </span>
        </Link>

        <Link
          to="/simple/accounts"
          className="flex flex-col gap-1 p-5 text-left transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-800/40"
        >
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
            Emergency buffer
          </span>
          <span className="text-2xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
            {emergencyRunwayMonths !== null
              ? `${emergencyRunwayMonths.toFixed(1)} mo`
              : formatCurrency(Math.round(emergencyBalance))}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {emergencyAccountsCount > 0
              ? `${formatCurrency(Math.round(emergencyBalance))} reserved`
              : "No emergency account tagged"}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {avgMonthlySpend > 0
              ? `Based on ${shortIDR(avgMonthlySpend)}/mo avg`
              : "Tracks against avg spending"}
          </span>
        </Link>

        <Link
          to="/simple/investments"
          className="flex flex-col gap-1 p-5 text-left transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-800/40"
        >
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400">
            <TrendingUp className="h-3.5 w-3.5 text-primary-500" />
            Wealth &amp; investments
          </span>
          <span className="text-2xl font-bold tracking-tight text-primary-600 tabular-nums dark:text-primary-400">
            {formatCurrency(Math.round(investedTotal))}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {monthlyInvestmentContribution > 0
              ? `Plan ${shortIDR(monthlyInvestmentContribution)}/mo · ${(estimatedAnnualReturn * 100).toFixed(1)}% est.`
              : hasTrackedPortfolio
                ? "Tracked portfolio"
                : "Contributed to portfolio"}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {projectedTotal > 0
              ? `Est. ${shortIDR(projectedTotal)} in ${horizonLabel}${investmentGrowth > 0 ? ` (+${investmentGrowth.toFixed(1)}%)` : ""}`
              : "Set up investment plan →"}
          </span>
        </Link>
      </section>
    </div>
  );
};
