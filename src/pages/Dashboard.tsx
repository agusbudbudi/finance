import { useState } from "react";
import { ArrowRight, Briefcase, FileSpreadsheet, Plus, TrendingUp } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useDashboardData } from "../hooks/useDashboardData";
import { useCreditCardStore } from "../stores/useCreditCardStore";
import { BalanceHero } from "../components/dashboard/BalanceHero";
import { DashboardMetricGrid } from "../components/dashboard/DashboardMetricGrid";
import { NeedsAttentionStrip } from "../components/dashboard/NeedsAttentionStrip";
import { SpendingAnalyticsChart } from "../components/dashboard/SpendingAnalyticsChart";
import { CategoryBreakdownCard } from "../components/dashboard/CategoryBreakdownCard";
import { AccountsAndCardsCard } from "../components/dashboard/AccountsAndCardsCard";
import { UpcomingBillsList } from "../components/dashboard/UpcomingBillsList";
import {
  ActivityDrawer,
  type ActivityItem,
  CalendarOverview,
  type DayData,
  DayDetailDrawer,
} from "../components/dashboard/CalendarOverview";
import { PostBillDrawer } from "../components/recurring/PostBillDrawer";
import { usePaidFrom } from "../components/recurring/RecurringDrawer";
import { useRecurringStore } from "../stores/useRecurringStore";
import { billForMonth } from "../utils/recurring";
import { toast } from "../components/common/Toast";
import { QuickLogModal } from "../components/dashboard/QuickLogModal";
import { MonthSelector } from "../components/common/MonthSelector";
import { formatCurrency } from "../utils/formatters";
import { MobileActionBar, PageHeader } from "../components/common/layout";
import { headerActionClass } from "../components/common/Button";

type Panel =
  | { kind: "quicklog" }
  | { kind: "day"; data: DayData }
  | { kind: "activity"; items: ActivityItem[] }
  | { kind: "post"; id: string };

export const Dashboard = () => {
  const navigate = useNavigate();
  const [selectedMonth, setSelectedMonth] = useState(() => format(new Date(), "yyyy-MM"));
  // One side panel at a time: quick log, a calendar day, all activity, or a bill being posted.
  const [panel, setPanel] = useState<Panel | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const postTransaction = useRecurringStore((st) => st.postTransaction);
  const subscriptions = useRecurringStore((st) => st.subscriptions);
  const paidFrom = usePaidFrom();
  const [quickLogType, setQuickLogType] = useState<"expense" | "income">(
    "expense",
  );

  const { cards } = useCreditCardStore();
  const data = useDashboardData(selectedMonth);
  const monthName = format(parseISO(`${data.currentMonth}-01`), "MMMM");

  const openQuickLog = (type: "expense" | "income" = "expense") => {
    setQuickLogType(type);
    setPanel({ kind: "quicklog" });
  };

  const postingBill = panel?.kind === "post" ? subscriptions.find((x) => x.id === panel.id) ?? null : null;
  const confirmPost = async () => {
    if (!postingBill || isPosting) return;
    setIsPosting(true);
    const amount = billForMonth(postingBill, data.currentMonth).amount;
    try {
      await postTransaction(postingBill.id, data.currentMonth);
      toast.success("Recurring bill posted", `${postingBill.name} · ${formatCurrency(amount)}`);
      setPanel(null);
    } catch {
      toast.error("Couldn't post bill", "Please try again.");
    } finally {
      setIsPosting(false);
    }
  };

  const topOverBudget = data.overBudgetCategories[0];

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-24 md:pb-8 @container">
        {/* Page Header */}
        <PageHeader
          title="Home"
          description={<>Financial overview for {monthName} {data.currentMonth.slice(0, 4)}.</>}
          actions={
            <>
              <MonthSelector
              value={selectedMonth}
              onChange={(m) => {
                setSelectedMonth(m);
                setPanel(null); // panels are tied to the shown month (posting uses it)
              }}
            />
            <button
              type="button"
              onClick={() => openQuickLog("expense")}
              className={headerActionClass()}
            >
              <Plus className="h-4 w-4" />
              Quick log
            </button>
            </>
          }
        />

        {/* First-time Onboarding Banner */}
        {data.allAccountsCount === 0 && (
          <button
            type="button"
            onClick={() =>
              navigate("/settings", { state: { openExcelImport: true } })
            }
            className="group flex w-full flex-col items-start justify-between gap-4 rounded-lg border border-primary-200 bg-primary-50/70 p-4 text-left transition-colors hover:bg-primary-50 sm:flex-row sm:items-center dark:border-primary-500/30 dark:bg-primary-500/10 dark:hover:bg-primary-500/15"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-100 text-primary-600 dark:bg-primary-500/20 dark:text-primary-300">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Set up your financial system
                </h2>
                <p className="text-xs text-gray-600 dark:text-primary-100/70">
                  Import your data from an Excel workbook or add your bank buckets to get started.
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-primary-600 shadow-sm dark:bg-primary-500 dark:text-white dark:shadow-none">
              Import data
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        )}

        {/* Actionable Alerts (only renders when there are items needing attention) */}
        <NeedsAttentionStrip
          overBudgetCount={data.overBudgetCategories.length}
          overBudgetTopLabel={topOverBudget?.label}
          overBudgetTopExcess={
            topOverBudget ? topOverBudget.amount - topOverBudget.budget : 0
          }
          pendingAllocationsCount={data.pendingAllocations.length}
          pendingAllocationsTotal={data.pendingAllocationsTotal}
          unpostedBillsCount={data.unpostedRecurring.length}
          billsDueTotal={data.billsDueTotal}
          urgentCard={data.nearestDueCard}
          pendingFreelanceCount={data.pendingFreelanceIncomes.length}
        />

        {/* Primary Cash Position & Monthly Pacing */}
        <BalanceHero
          month={data.currentMonth}
          isCurrentMonth={data.isCurrentMonth}
          totalBalance={data.totalBalance}
          netWorth={data.netWorth}
          totalCCSpent={data.totalCCSpent}
          activeBucketsCount={data.accounts.length}
          monthlyIncome={data.monthlyIncome}
          monthlyExpenses={data.monthlyExpenses}
          monthlyExpensesCount={data.monthlyExpensesCount}
          prevMonthExpenses={data.prevMonthExpenses}
          prevMonth={data.prevMonth}
          budgetLimit={data.budgetLimit}
          budgetUtilization={data.budgetUtilization}
          expectedPacing={data.expectedPacing}
          dailySafeSpend={data.insights.dailySafeSpend}
          daysToPayday={data.insights.daysToPayday}
          salaryDay={data.insights.salaryDay}
          salaryBank={data.insights.salaryBank}
          emergencyBalance={data.insights.emergencyBalance}
          monthsBuffer={data.insights.monthsBuffer}
        />

        {/* Core 4-Column KPI Strip */}
        <DashboardMetricGrid
          monthName={monthName}
          monthlyIncome={data.monthlyIncome}
          monthlyExpenses={data.monthlyExpenses}
          leftOver={data.leftOver}
          savingsRate={data.savingsRate}
          budgetLimit={data.budgetLimit}
          budgetUtilization={data.budgetUtilization}
          totalCCSpent={data.totalCCSpent}
          totalCCLimit={data.totalCCLimit}
          ccUtilization={data.ccUtilization}
          nearestCardDaysToDue={data.nearestDueCard?.daysToDue ?? null}
          investedTotal={data.investedTotal}
          projectedTotal={data.projectedTotal}
          investmentGrowth={data.investmentGrowth}
        />

        {/* Main 2-Column Analytical & Operational Workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left / Analytical Column */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            <SpendingAnalyticsChart expenseData={data.expenseData} />
            <CategoryBreakdownCard
              categories={data.spendingByCategory}
              totalSpent={data.monthlyExpenses}
              monthName={monthName}
              onQuickLogExpense={() => openQuickLog("expense")}
            />
            <AccountsAndCardsCard
              accounts={data.accounts}
              totalBalance={data.totalBalance}
              creditCards={data.creditCards}
            />
          </div>

          {/* Right / Operational Column */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            <UpcomingBillsList
              month={data.currentMonth}
              isCurrentMonth={data.isCurrentMonth}
              unpostedRecurring={data.unpostedRecurring}
              pendingAllocations={data.pendingAllocations}
              accounts={data.accounts}
              cards={cards}
              onPost={(sub) => setPanel({ kind: "post", id: sub.id })}
            />
            <CalendarOverview
              month={data.currentMonth}
              onOpenDay={(day) => setPanel({ kind: "day", data: day })}
              onViewAll={(items) => setPanel({ kind: "activity", items })}
            />

            {/* Compact Wealth & Side Income Snapshot */}
            <section
              aria-label="Wealth and side income summary"
              className="grid grid-cols-1 divide-y divide-gray-100 rounded-lg border border-gray-100 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-900"
            >
              <button
                type="button"
                onClick={() => navigate("/investments")}
                className="flex flex-col gap-1 p-4 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                  <TrendingUp className="h-3.5 w-3.5 text-primary-500" />
                  Monthly invest plan
                </span>
                <span className="text-base font-bold text-gray-900 tabular-nums dark:text-white">
                  {formatCurrency(data.monthlyInvestmentContribution)}
                </span>
                <span className="text-xs text-gray-400">
                  Est. {(data.estimatedAnnualReturn * 100).toFixed(1)}% annual return
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate("/income")}
                className="flex flex-col gap-1 p-4 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                  <Briefcase className="h-3.5 w-3.5 text-emerald-500" />
                  Side income ({monthName})
                </span>
                <span className="text-base font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {formatCurrency(data.monthlyFreelanceTotal)}
                </span>
                <span className="text-xs text-gray-400">
                  {data.monthPendingFreelanceCount > 0
                    ? `${data.monthPendingFreelanceCount} pending allocation`
                    : "All allocated this month"}
                </span>
              </button>
            </section>
          </div>
        </div>

        {/* Mobile Sticky Action Bar */}
        <MobileActionBar>
          <button
            type="button"
            onClick={() => openQuickLog("expense")}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-500 text-sm font-semibold text-white active:bg-primary-600"
          >
            <Plus className="h-5 w-5" />
            Quick log
          </button>
        </MobileActionBar>
      </div>

      <QuickLogModal
        isOpen={panel?.kind === "quicklog"}
        onClose={() => setPanel(null)}
        defaultType={quickLogType}
        asDrawer
      />
      <DayDetailDrawer data={panel?.kind === "day" ? panel.data : null} onClose={() => setPanel(null)} />
      <ActivityDrawer activities={panel?.kind === "activity" ? panel.items : null} onClose={() => setPanel(null)} />
      <PostBillDrawer
        bill={postingBill}
        month={data.currentMonth}
        paidFrom={postingBill ? paidFrom(postingBill.accountId) : null}
        isPosting={isPosting}
        onCancel={() => setPanel(null)}
        onConfirm={confirmPost}
      />
    </div>
  );
};
