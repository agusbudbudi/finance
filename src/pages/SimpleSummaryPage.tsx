import { ReactNode, useMemo, useState } from "react";
import { ArrowRight, CreditCard, Info } from "lucide-react";
import { addMonths, differenceInCalendarDays, format, getDaysInMonth, parseISO, subMonths } from "date-fns";
import {
  PieChart as RePieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart as ReBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { useSimpleTransactionStore } from "../stores/useSimpleTransactionStore";
import { useAccountsStore } from "../stores/useAccountsStore";
import { useStatementStore } from "../stores/useStatementStore";
import { useCreditCardStore } from "../stores/useCreditCardStore";
import { cardUsage, formatPeriod, periodForMonth, resolveCard } from "../utils/creditCard";
import { useSimpleBudgetStore } from "../stores/useSimpleBudgetStore";
import { useProfileStore } from "../stores/useProfileStore";
import { useInvestmentStore } from "../stores/useInvestmentStore";
import { MonthSelector } from "../components/common/MonthSelector";
import { EmptyState } from "../components/common/EmptyState";
import { PageHeader } from "../components/common/layout";
import { SegmentedControl } from "../components/common/SegmentedControl";
import { plural } from "../utils/plural";
import { CreditCardArt, IncomeArt, SavingsArt, SpendingArt } from "../components/dashboard/HeroArt";
import { useUIStore } from "../stores/useUIStore";
import { isNotCounted } from "../utils/simpleFlows";
import { accountMonth, currentBalance, resolveAccount } from "../utils/accountBalance";
import { spentAcrossBudgets } from "../utils/simpleBudget";
import { summarizeSimpleInvestments } from "../utils/simpleInvestment";
import { formatCurrency } from "../utils/formatters";
import { LoadMore, useLoadMore } from "../components/common/LoadMore";
import { MonthCloseCard } from "../components/simple-mode/MonthCloseCard";
import { SimpleAttentionStrip } from "../components/simple-mode/SimpleAttentionStrip";
import { MonthlyPacingCard } from "../components/simple-mode/MonthlyPacingCard";
import { SubCategoryCompareChart } from "../components/simple-mode/SubCategoryCompareChart";
import { MonthlyBudgetAllocationsCard } from "../components/simple-mode/MonthlyBudgetAllocationsCard";
import { SummaryTrendChart } from "../components/simple-mode/SummaryTrendChart";
import { SummaryUpcomingBills } from "../components/simple-mode/SummaryUpcomingBills";
import { SummaryReimbursementsTab } from "../components/simple-mode/SummaryReimbursementsTab";
import { dueDateFor } from "../utils/recurring";
import {
  SummaryCalendarCard,
  SummaryDayDrawer,
  type SimpleDayData,
} from "../components/simple-mode/SummaryCalendarCard";
import { OverTimePositionCard } from "../components/simple-mode/OverTimePositionCard";
import { OverTimeSavingsChart } from "../components/simple-mode/OverTimeSavingsChart";
import { OverTimeLiquidAssets } from "../components/simple-mode/OverTimeLiquidAssets";
import { OverTimeAccountsAndCards } from "../components/simple-mode/OverTimeAccountsAndCards";
import { OverTimeTopCategories } from "../components/simple-mode/OverTimeTopCategories";
import { SimpleAccountDrawer, type AccountPayload } from "../components/simple-mode/SimpleAccountDrawer";
import { SimpleBillDrawer, type BillPayload } from "../components/simple-mode/SimpleBillDrawer";
import { TransactionModal } from "../components/simple-mode/TransactionModal";
import { useBillStore } from "../stores/useBillStore";
import { useSimpleModeConfig } from "../hooks/useSimpleModeConfig";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { toast } from "../components/common/Toast";
import type { Account } from "../types/account";
import type { Bill } from "../types/bill";
import type { SimpleTransaction } from "../types/simpleTransaction";

type Scope = "monthly" | "overtime";
type Tab = "overview" | "income" | "spending" | "cc" | "reimbursements";
type Row = [string, number];

/** Id prefix of a receiving leg mirrored from an own-account transfer expense. */
const MIRROR = "transfer-in:";

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const short = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} jt` : n >= 1000 ? `${Math.round(n / 1000)} rb` : `${n}`;

const sumBy = (txs: { amount: number }[]) => txs.reduce((s, t) => s + t.amount, 0);
const groupBy = <T extends { amount: number }>(txs: T[], key: (t: T) => string): Row[] =>
  Object.entries(
    txs.reduce(
      (acc, t) => {
        acc[key(t)] = (acc[key(t)] || 0) + t.amount;
        return acc;
      },
      {} as Record<string, number>,
    ),
  ).sort((a, b) => b[1] - a[1]);

export const SimpleSummaryPage = () => {
  const { transactions } = useSimpleTransactionStore();
  const { accounts, updateAccount, deleteAccount } = useAccountsStore();
  const { updateBill, deleteBill, setManuallyPaid } = useBillStore();
  const statements = useStatementStore((st) => st.statements);
  const cards = useCreditCardStore((st) => st.cards);
  const budgets = useSimpleBudgetStore((st) => st.budgets);
  const profile = useProfileStore((st) => st.profile);
  const investment = useInvestmentStore((st) => st.investment);
  const { config } = useSimpleModeConfig();
  const selectedMonth = useUIStore((s) => s.simpleMonth);
  const setSelectedMonth = useUIStore((s) => s.setSimpleMonth);
  const [scope, setScope] = useState<Scope>("monthly");
  const [rangeMonths, setRangeMonths] = useState<"6" | "12">("6");
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  // Credit card tab: calendar month, or each card's billing period (so it lines up with the statement).
  const [ccView, setCcView] = useState<"month" | "period">("month");
  const [openDay, setOpenDay] = useState<SimpleDayData | null>(null);
  const [accountDrawer, setAccountDrawer] = useState<{ account: Account; mode: "view" | "edit" } | null>(null);
  const [billDrawer, setBillDrawer] = useState<{ bill: Bill; mode: "view" | "edit" } | null>(null);
  const [txDrawer, setTxDrawer] = useState<SimpleTransaction | null>(null);
  const currentMonthStr = format(new Date(), "yyyy-MM");
  const monthName = format(parseISO(`${selectedMonth}-01`), "MMMM");
  const prevMonth = format(subMonths(parseISO(`${selectedMonth}-01`), 1), "yyyy-MM");
  const monthsCount = rangeMonths === "12" ? 12 : 6;

  const s = useMemo(() => {
    const expenses = transactions.filter(
      (t) => (t.type || "expense") === "expense" && t.date.startsWith(selectedMonth),
    );
    const incomes = transactions.filter((t) => t.type === "income" && t.date.startsWith(selectedMonth));

    const switchingOut = expenses.filter((t) => isNotCounted(t));
    const realSwitchingIn = incomes.filter((t) => isNotCounted(t));
    // A move between own accounts can be one expense record (fromBank to toBank) with no income record.
    // Mirror it as the receiving leg so it pairs up, unless the other side already recorded it.
    // Each real income record covers at most one transfer, and may sit in the neighbouring month.
    const day = (d: string) => parseISO(d).getTime();
    const coverers = transactions.filter(
      (i) => i.type === "income" && isNotCounted(i) && !!resolveAccount(accounts, i.toBank),
    );
    const used = new Set<string>();
    const mirroredIn: SimpleTransaction[] = switchingOut
      .filter((t) => {
        if (t.fromCC || !t.toBank) return false;
        const dest = resolveAccount(accounts, t.toBank);
        if (!dest) return false;
        const cover = coverers.find(
          (i) =>
            !used.has(i.id) &&
            i.amount === t.amount &&
            resolveAccount(accounts, i.toBank)?.id === dest.id &&
            Math.abs(day(i.date) - day(t.date)) <= 86_400_000,
        );
        if (cover) used.add(cover.id);
        return !cover;
      })
      .map((t) => ({
        ...t,
        id: `${MIRROR}${t.id}`,
        type: "income",
        description: `Transfer in from ${t.fromBank || "another account"}`,
      }));
    const switchingIn = [...realSwitchingIn, ...mirroredIn];
    const totalSwitchingOut = sumBy(switchingOut);
    const totalSwitchingIn = sumBy(switchingIn);

    const totalExpense = sumBy(expenses);
    const totalPureExpense = totalExpense - totalSwitchingOut;
    const totalIncome = sumBy(incomes);
    const totalPureIncome = totalIncome - sumBy(realSwitchingIn);

    const cc = expenses.filter((t) => t.fromCC);
    const totalCCExpense = sumBy(cc);
    const totalPureCCExpense = totalCCExpense - sumBy(cc.filter((t) => isNotCounted(t)));

    const sub = (t: { category: string; subCategory: string }) => `${t.category} > ${t.subCategory}`;
    return {
      expenses,
      incomes,
      switchingOut,
      switchingIn,
      realSwitchingInCount: realSwitchingIn.length,
      totalSwitchingOut,
      totalSwitchingIn,
      netSwitching: totalSwitchingOut - totalSwitchingIn,
      totalExpense,
      totalPureExpense,
      totalIncome,
      totalPureIncome,
      totalCCExpense,
      totalPureCCExpense,
      leftOver: totalPureIncome - totalPureExpense,
      expenseCats: groupBy(expenses, (t) => t.category),
      expenseSubs: groupBy(expenses, sub),
      incomeCats: groupBy(incomes, (t) => t.category),
      incomeSubs: groupBy(incomes, sub),
      pureIncomeSubs: groupBy(incomes.filter((t) => !isNotCounted(t)), sub),
      pureExpenseSubs: groupBy(expenses.filter((t) => !isNotCounted(t)), sub),
      ccCats: groupBy(cc, (t) => t.category),
      ccSubs: groupBy(cc, sub),
    };
  }, [transactions, selectedMonth, accounts]);

  // Per-card billing periods that end in the selected month. Cards with their own statement day each
  // get their own window, so the numbers can be matched against that card's statement.
  const ccPeriod = useMemo(() => {
    if (cards.length === 0) return null;
    const periods = cards.map((c) => ({ card: c, period: periodForMonth(c.billingCycle.statementDate, selectedMonth) }));
    const rows = transactions.filter((t) => {
      if ((t.type || "expense") !== "expense" || !t.fromCC) return false;
      const card = resolveCard(cards, t.creditCardName);
      const p = periods.find((x) => x.card.id === card?.id)?.period;
      return !!p && t.date >= p.start && t.date <= p.end;
    });
    const gross = sumBy(rows);
    const sub = (t: { category: string; subCategory: string }) => `${t.category} > ${t.subCategory}`;
    return {
      periods,
      gross,
      pure: gross - sumBy(rows.filter((t) => isNotCounted(t))),
      cats: groupBy(rows, (t) => t.category),
      subs: groupBy(rows, sub),
    };
  }, [cards, transactions, selectedMonth]);
  const showPeriod = ccView === "period" && !!ccPeriod;

  const savingRate = s.totalPureIncome > 0 ? (s.leftOver / s.totalPureIncome) * 100 : null;

  const monthlyMetrics = useMemo(() => {
    const now = new Date();
    const isCurrentMonth = selectedMonth === currentMonthStr;
    const daysInMonth = getDaysInMonth(parseISO(`${selectedMonth}-01`));
    const currentDay = now.getDate();

    const prevMonthPureExpense = transactions
      .filter((t) => (t.type || "expense") === "expense" && t.date.startsWith(prevMonth) && !isNotCounted(t))
      .reduce((sum, t) => sum + t.amount, 0);

    const totalBudget = budgets.reduce((sum, b) => sum + b.amount, 0);
    const budgetedSpent = spentAcrossBudgets(budgets, transactions, selectedMonth);
    const expectedPacing = isCurrentMonth ? (currentDay / daysInMonth) * 100 : 100;

    const salaryDay = profile?.salaryDay ?? null;
    let daysToPayday: number | null = null;
    if (salaryDay) {
      if (salaryDay > currentDay) daysToPayday = salaryDay - currentDay;
      else if (salaryDay === currentDay) daysToPayday = 0;
      else daysToPayday = daysInMonth - currentDay + salaryDay;
    }

    const calendarDaysLeft = Math.max(1, daysInMonth - currentDay + 1);
    const safeDivisor =
      daysToPayday !== null && daysToPayday > 0 ? daysToPayday : calendarDaysLeft;
    const budgetRemaining = totalBudget - budgetedSpent;
    const dailySafeSpend =
      isCurrentMonth && totalBudget > 0 ? Math.max(0, budgetRemaining) / safeDivisor : null;
    const daysLeftLabel =
      totalBudget === 0
        ? ""
        : !isCurrentMonth
          ? `${formatCurrency(Math.round(budgetedSpent))} of ${formatCurrency(Math.round(totalBudget))} spent`
          : budgetRemaining <= 0
            ? "Budget limit reached for this period"
            : `${formatCurrency(Math.round(budgetRemaining))} left ÷ ${safeDivisor} ${
                daysToPayday !== null && daysToPayday > 0 ? "days to payday" : "days left in month"
              }`;

    return {
      isCurrentMonth,
      prevMonthPureExpense,
      totalBudget,
      budgetedSpent,
      expectedPacing,
      dailySafeSpend,
      daysLeftLabel,
    };
  }, [budgets, profile, transactions, selectedMonth, currentMonthStr, prevMonth]);

  const overTimeMetrics = useMemo(() => {
    const now = new Date();
    const daysInMonth = getDaysInMonth(now);
    const currentDay = now.getDate();

    const accountBalances = accounts.map((a) => ({
      account: a,
      balance: currentBalance(a, accounts, transactions, statements, now),
    }));
    const known = accountBalances.filter((r) => r.balance !== null);
    const totalBalance = known.reduce((sum, r) => sum + (r.balance ?? 0), 0);

    // Change since last month end, over accounts with a balance in both months (like for like).
    const lastMonthStr = format(subMonths(now, 1), "yyyy-MM");
    let liquidNow = 0;
    let liquidLastMonth = 0;
    let comparedCount = 0;
    for (const r of known) {
      const prev = accountMonth(r.account, lastMonthStr, accounts, transactions, statements).closing;
      if (prev === null) continue;
      liquidNow += r.balance ?? 0;
      liquidLastMonth += prev;
      comparedCount++;
    }
    const liquidChange = comparedCount > 0 ? liquidNow - liquidLastMonth : null;
    const liquidChangePct =
      liquidChange !== null && liquidLastMonth > 0 ? (liquidChange / liquidLastMonth) * 100 : null;

    const totalCardDebt = cards.reduce((sum, c) => sum + cardUsage(c).outstanding, 0);
    const totalCCLimit = cards.reduce((sum, c) => sum + c.creditLimit, 0);
    const ccUtilization = totalCCLimit > 0 ? (totalCardDebt / totalCCLimit) * 100 : 0;
    const todayStr = format(now, "yyyy-MM-dd");
    const cardDueDays = cards.map((c) => {
      const unpaid = c.statements
        .filter((st) => !st.isPaid)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
      let targetDateStr: string;
      if (unpaid) {
        targetDateStr = unpaid.dueDate.slice(0, 10);
      } else {
        const thisDue = dueDateFor(currentMonthStr, c.billingCycle.dueDate);
        targetDateStr =
          thisDue >= todayStr
            ? thisDue
            : dueDateFor(format(addMonths(now, 1), "yyyy-MM"), c.billingCycle.dueDate);
      }
      return differenceInCalendarDays(parseISO(targetDateStr), now);
    });
    const nearestCardDueDays =
      cardDueDays.length > 0 ? Math.min(...cardDueDays) : null;
    const netWorth = totalBalance - totalCardDebt;

    const invSummary = summarizeSimpleInvestments({
      accounts,
      statements,
      transactions,
      investment,
      month: currentMonthStr,
    });
    const investedTotal =
      invSummary.currentPortfolioValue > 0
        ? invSummary.currentPortfolioValue
        : invSummary.plannedPrincipal;
    const projectedTotal = invSummary.projectedTotal;
    const investmentGrowth = invSummary.investmentGrowth;
    const monthlyInvestmentContribution = investment?.monthlyContribution || 0;
    const estimatedAnnualReturn = investment?.estimatedAnnualReturn || 0;
    const horizonMonths = invSummary.horizonMonths;
    const hasTrackedPortfolio = invSummary.hasTrackedPortfolio;

    const emergencyList = accountBalances.filter((r) => r.account.purpose === "emergency_fund");
    const emergencyBalance = emergencyList.reduce((sum, r) => sum + (r.balance ?? 0), 0);

    // Average monthly pure spending across active months in the selected Over time window
    const end = parseISO(`${currentMonthStr}-01`);
    const windowKeys = new Set(
      Array.from({ length: monthsCount }, (_, i) =>
        format(subMonths(end, monthsCount - 1 - i), "yyyy-MM"),
      ),
    );
    const monthlyTotals = new Map<string, number>();
    for (const t of transactions) {
      if ((t.type || "expense") !== "expense" || isNotCounted(t)) continue;
      const m = t.date.slice(0, 7);
      if (!windowKeys.has(m)) continue;
      monthlyTotals.set(m, (monthlyTotals.get(m) ?? 0) + t.amount);
    }
    const avgMonthlySpend =
      monthlyTotals.size > 0
        ? [...monthlyTotals.values()].reduce((a, b) => a + b, 0) / monthlyTotals.size
        : 0;
    const emergencyRunwayMonths =
      emergencyList.length > 0 && avgMonthlySpend > 0 ? emergencyBalance / avgMonthlySpend : null;

    const salaryDay = profile?.salaryDay ?? null;
    let daysToPayday: number | null = null;
    if (salaryDay) {
      if (salaryDay > currentDay) daysToPayday = salaryDay - currentDay;
      else if (salaryDay === currentDay) daysToPayday = 0;
      else daysToPayday = daysInMonth - currentDay + salaryDay;
    }

    return {
      totalBalance,
      liquidChange,
      liquidChangePct,
      liquidLastMonth,
      knownAccountsCount: known.length,
      totalAccountsCount: accounts.length,
      totalCardDebt,
      totalCCLimit,
      ccUtilization,
      nearestCardDueDays,
      netWorth,
      emergencyBalance,
      emergencyAccountsCount: emergencyList.length,
      emergencyRunwayMonths,
      avgMonthlySpend,
      daysToPayday,
      salaryDay,
      investedTotal,
      projectedTotal,
      investmentGrowth,
      monthlyInvestmentContribution,
      estimatedAnnualReturn,
      horizonMonths,
      hasTrackedPortfolio,
    };
  }, [accounts, statements, cards, profile, investment, transactions, currentMonthStr, monthsCount]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "income", label: "Income" },
    { id: "spending", label: "Spending" },
    { id: "cc", label: "Credit card" },
    { id: "reimbursements", label: "Reimbursement" },
  ];

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 flex flex-col gap-5 pb-20 @container">
        {/* Header */}
        <PageHeader
          title="Summary"
          description={
            scope === "monthly"
              ? `Financial overview for ${monthName}.`
              : `Position today and trends over the last ${monthsCount} months.`
          }
          actions={
            <>
              <SegmentedControl
                mode="tabs"
                aria-label="Summary scope"
                value={scope}
                onChange={(next) => {
                  setScope(next);
                  setOpenDay(null);
                }}
                options={[
                  { value: "monthly", label: "Monthly" },
                  { value: "overtime", label: "Over time" },
                ]}
              />
              {scope === "monthly" ? (
                <MonthSelector
                  value={selectedMonth}
                  onChange={(m) => {
                    setSelectedMonth(m);
                    setOpenDay(null);
                  }}
                />
              ) : (
                <SegmentedControl
                  mode="tabs"
                  aria-label="Trend window"
                  value={rangeMonths}
                  onChange={setRangeMonths}
                  options={[
                    { value: "6", label: "6 months" },
                    { value: "12", label: "12 months" },
                  ]}
                />
              )}
            </>
          }
        />

        <SimpleAttentionStrip
          month={scope === "monthly" ? selectedMonth : currentMonthStr}
        />

        {scope === "overtime" ? (
          <>
            <OverTimePositionCard
              totalBalance={overTimeMetrics.totalBalance}
              liquidChange={overTimeMetrics.liquidChange}
              liquidChangePct={overTimeMetrics.liquidChangePct}
              liquidLastMonth={overTimeMetrics.liquidLastMonth}
              knownAccountsCount={overTimeMetrics.knownAccountsCount}
              totalAccountsCount={overTimeMetrics.totalAccountsCount}
              totalCardDebt={overTimeMetrics.totalCardDebt}
              totalCCLimit={overTimeMetrics.totalCCLimit}
              ccUtilization={overTimeMetrics.ccUtilization}
              nearestCardDueDays={overTimeMetrics.nearestCardDueDays}
              netWorth={overTimeMetrics.netWorth}
              emergencyBalance={overTimeMetrics.emergencyBalance}
              emergencyAccountsCount={overTimeMetrics.emergencyAccountsCount}
              emergencyRunwayMonths={overTimeMetrics.emergencyRunwayMonths}
              avgMonthlySpend={overTimeMetrics.avgMonthlySpend}
              daysToPayday={overTimeMetrics.daysToPayday}
              salaryDay={overTimeMetrics.salaryDay}
              investedTotal={overTimeMetrics.investedTotal}
              projectedTotal={overTimeMetrics.projectedTotal}
              investmentGrowth={overTimeMetrics.investmentGrowth}
              monthlyInvestmentContribution={overTimeMetrics.monthlyInvestmentContribution}
              estimatedAnnualReturn={overTimeMetrics.estimatedAnnualReturn}
              horizonMonths={overTimeMetrics.horizonMonths}
              hasTrackedPortfolio={overTimeMetrics.hasTrackedPortfolio}
            />

            <OverTimeLiquidAssets
              month={currentMonthStr}
              monthsCount={monthsCount}
              accounts={accounts}
              transactions={transactions}
              statements={statements}
              onSelectAccount={(account) => {
                setOpenDay(null);
                setBillDrawer(null);
                setTxDrawer(null);
                setAccountDrawer({ account, mode: "view" });
              }}
            />

            <SummaryTrendChart
              month={currentMonthStr}
              monthsCount={monthsCount}
              transactions={transactions}
            />

            <OverTimeSavingsChart
              month={currentMonthStr}
              monthsCount={monthsCount}
              transactions={transactions}
            />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <OverTimeAccountsAndCards
                  onSelectAccount={(account) => {
                    setOpenDay(null);
                    setBillDrawer(null);
                    setTxDrawer(null);
                    setAccountDrawer({ account, mode: "view" });
                  }}
                />
              </div>
              <div className="lg:col-span-5">
                <OverTimeTopCategories
                  month={currentMonthStr}
                  monthsCount={monthsCount}
                  transactions={transactions}
                />
              </div>
            </div>
          </>
        ) : (
          <>

      {/* Key numbers */}
      <section
        aria-label={`${monthName} key numbers`}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Stat
          label={`Income in ${monthName}`}
          art={<IncomeArt size={44} />}
          value={rp(s.totalPureIncome)}
          valueClass="text-emerald-600 dark:text-emerald-400"
          lines={[`Gross ${rp(s.totalIncome)}`, `${plural(s.incomes.length, "entry", "entries")} · incl. ${plural(s.realSwitchingInCount, "reimbursement")}`]}
        />
        <Stat
          label={`Spending in ${monthName}`}
          art={<SpendingArt size={44} />}
          value={rp(s.totalPureExpense)}
          lines={[
            `${rp(Math.round(s.totalPureExpense / 30))}/day avg · Gross ${rp(s.totalExpense)}`,
            `${s.expenses.length - s.switchingOut.length} personal · ${s.expenses.length} total items`,
          ]}
        />
        <Stat
          label="Left over"
          art={<SavingsArt size={44} />}
          value={`${s.leftOver < 0 ? "− " : ""}${rp(Math.abs(s.leftOver))}`}
          valueClass={s.leftOver < 0 ? "text-rose-600 dark:text-rose-400" : "text-gray-900 dark:text-white"}
          lines={[
            savingRate === null ? "No income recorded yet" : `${savingRate.toFixed(0)}% of income kept`,
            "Income minus spending",
          ]}
        />
        <Stat
          label="Credit card usage"
          art={<CreditCardArt size={44} />}
          value={rp(s.totalCCExpense)}
          valueClass="text-purple-600 dark:text-purple-400"
          lines={[`Pure ${rp(s.totalPureCCExpense)}`, "Total spending placed on credit cards this month."]}
        />
      </section>

      {/* Monthly pacing, safe-to-spend & MoM comparison */}
      <MonthlyPacingCard
        month={selectedMonth}
        isCurrentMonth={monthlyMetrics.isCurrentMonth}
        totalBudget={monthlyMetrics.totalBudget}
        budgetedSpent={monthlyMetrics.budgetedSpent}
        expectedPacing={monthlyMetrics.expectedPacing}
        dailySafeSpend={monthlyMetrics.dailySafeSpend}
        daysLeftLabel={monthlyMetrics.daysLeftLabel}
        totalPureExpense={s.totalPureExpense}
        prevMonthPureExpense={monthlyMetrics.prevMonthPureExpense}
        prevMonth={prevMonth}
      />

      {/* Sub category spending against last month */}
      <SubCategoryCompareChart month={selectedMonth} transactions={transactions} />

      {/* Month close: accounts, bills, card bills, budgets, categories */}
      <MonthCloseCard month={selectedMonth} />

      {/* Reimbursement tracking */}
      <section
        aria-label="Reimbursement tracking"
        className="flex flex-col gap-4 rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Reimbursement tracking</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Money you paid out for others, lent or moved away ("Switching Out", Account Transfer) vs money that came back ("Switching In", Loan).
              Neither is counted as income or spending.
            </p>
          </div>
          {(s.switchingOut.length > 0 || s.switchingIn.length > 0) && activeTab !== "reimbursements" && (
            <button
              type="button"
              onClick={() => setActiveTab("reimbursements")}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
            >
              Inspect transactions
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
          <FlowBox label="Switching out" value={rp(s.totalSwitchingOut)} sub={`${plural(s.switchingOut.length, "item")} paid`} />
          <ArrowRight className="hidden h-4 w-4 shrink-0 text-gray-300 md:block" aria-hidden="true" />
          <FlowBox label="Switching in" value={rp(s.totalSwitchingIn)} sub={`${plural(s.switchingIn.length, "item")} reimbursed`} />
          <span className="hidden text-gray-300 md:block" aria-hidden="true">=</span>
          <FlowBox
            label="Net balance"
            value={`${s.netSwitching > 0 ? "+ " : s.netSwitching < 0 ? "− " : ""}${rp(Math.abs(s.netSwitching))}`}
            sub={
              s.netSwitching > 0
                ? "Outstanding, still waiting to come back"
                : s.netSwitching < 0
                  ? "More switching in than out"
                  : "Fully reimbursed"
            }
            tone={s.netSwitching !== 0 ? "warn" : "ok"}
          />
        </div>
      </section>

      {/* Tabs */}
      <SegmentedControl
        mode="tabs"
        aria-label="Summary views"
        value={activeTab}
        onChange={setActiveTab}
        options={tabs.map((t) => ({ value: t.id, label: t.label }))}
      />

      {activeTab === "overview" && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <SummaryChart
              type="bar"
              title="Income distribution"
              description="Pure income by source detail (reimbursements and loans excluded)."
              data={s.pureIncomeSubs}
              palette={INCOME_COLORS}
            />
            <SummaryChart
              type="pie"
              title="Spending distribution"
              description="Pure spending by sub category (transfers and loans excluded)."
              data={s.pureExpenseSubs}
              palette={SPENDING_COLORS}
            />
          </div>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-5">
              <SummaryUpcomingBills
                month={selectedMonth}
                onSelectBill={(bill) => {
                  setOpenDay(null);
                  setAccountDrawer(null);
                  setTxDrawer(null);
                  setBillDrawer({ bill, mode: "view" });
                }}
              />
              <MonthlyBudgetAllocationsCard month={selectedMonth} />
            </div>
            <SummaryCalendarCard
              month={selectedMonth}
              transactions={transactions}
              onOpenDay={(day) => {
                setAccountDrawer(null);
                setBillDrawer(null);
                setTxDrawer(null);
                setOpenDay(day);
              }}
            />
          </div>
        </div>
      )}

      {activeTab === "income" && (
        <Breakdown
          pureLabel={`${monthName} pure income`}
          pure={s.totalPureIncome}
          grossLabel="Gross income"
          gross={s.totalIncome}
          valueClass="text-emerald-600 dark:text-emerald-400"
          barClass="bg-emerald-500"
          cats={s.incomeCats}
          subs={s.incomeSubs}
          base={s.totalIncome}
          baseLabel="% of gross income"
        />
      )}

      {activeTab === "spending" && (
        <Breakdown
          pureLabel={`${monthName} pure spending`}
          pure={s.totalPureExpense}
          grossLabel="Gross spending"
          gross={s.totalExpense}
          valueClass="text-gray-900 dark:text-white"
          barClass="bg-amber-500"
          cats={s.expenseCats}
          subs={s.expenseSubs}
          base={s.totalPureIncome}
          baseLabel="% of income"
        />
      )}

      {activeTab === "cc" && (
        <>
        {ccPeriod && (
          <div className="flex flex-col gap-2">
            <SegmentedControl
              mode="tabs"
              aria-label="Credit card period"
              value={ccView}
              onChange={setCcView}
              options={[
                { value: "month", label: "Calendar month" },
                { value: "period", label: "Statement period" },
              ]}
            />
            {showPeriod && (
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                {ccPeriod.periods.map(({ card, period }) => (
                  <li key={card.id}>
                    <strong className="font-semibold text-gray-700 dark:text-gray-200">{card.cardName}</strong>{" "}
                    {formatPeriod(period)} (statement on day {card.billingCycle.statementDate})
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <Breakdown
          pureLabel={showPeriod ? "Pure credit card spending this period" : `${monthName} pure credit card spending`}
          pure={showPeriod ? ccPeriod.pure : s.totalPureCCExpense}
          grossLabel="Gross credit card spending"
          gross={showPeriod ? ccPeriod.gross : s.totalCCExpense}
          valueClass="text-purple-600 dark:text-purple-400"
          barClass="bg-purple-500"
          cats={showPeriod ? ccPeriod.cats : s.ccCats}
          subs={showPeriod ? ccPeriod.subs : s.ccSubs}
          base={s.totalPureIncome}
          baseLabel="% of income"
          icon={<CreditCard className="h-4 w-4 text-purple-500" />}
        />
        </>
      )}

      {activeTab === "reimbursements" && (
        <SummaryReimbursementsTab
          switchingOut={s.switchingOut}
          switchingIn={s.switchingIn}
          net={s.netSwitching}
          onSelectTx={(tx) => {
            setOpenDay(null);
            setAccountDrawer(null);
            setBillDrawer(null);
            // A mirrored receiving leg opens the expense record it comes from.
            setTxDrawer(tx.id.startsWith(MIRROR) ? (transactions.find((t) => t.id === tx.id.slice(MIRROR.length)) ?? null) : tx);
          }}
        />
      )}
          </>
        )}
      </div>

      <SummaryDayDrawer data={openDay} onClose={() => setOpenDay(null)} />
      <SimpleAccountDrawer
        isOpen={accountDrawer !== null}
        onClose={() => setAccountDrawer(null)}
        account={accountDrawer?.account ?? null}
        mode={accountDrawer?.mode ?? "view"}
        onModeChange={(next) =>
          setAccountDrawer((prev) => (prev ? { ...prev, mode: next } : null))
        }
        month={scope === "monthly" ? selectedMonth : currentMonthStr}
        bankSuggestions={config?.banks ?? []}
        onSave={async (payload: AccountPayload, id?: string) => {
          if (!id) return;
          await updateAccount(id, payload);
          toast.success("Account updated", payload.name);
        }}
        onDelete={async (acc: Account) => {
          const ok = await confirmDialog({
            title: `Delete ${acc.name}?`,
            description:
              "Transactions and imported statements stay; they just won't count toward an account until one uses this bank name again. This can't be undone.",
            confirmLabel: "Delete account",
          });
          if (!ok) return;
          await deleteAccount(acc.id);
          setAccountDrawer(null);
          toast.success("Account deleted", acc.name);
        }}
      />
      <SimpleBillDrawer
        isOpen={billDrawer !== null}
        onClose={() => setBillDrawer(null)}
        bill={billDrawer?.bill ?? null}
        mode={billDrawer?.mode ?? "view"}
        onModeChange={(next) =>
          setBillDrawer((prev) => (prev ? { ...prev, mode: next } : null))
        }
        month={selectedMonth}
        onToggleManual={async (row) => {
          const paid = row.status !== "manual";
          await setManuallyPaid(row.bill.id, selectedMonth, paid);
          toast.success(paid ? "Marked paid" : "Mark removed", `${row.bill.name}`);
        }}
        onSave={async (payload: BillPayload, id?: string) => {
          if (!id) return;
          await updateBill(id, payload);
          toast.success("Bill updated", payload.name);
        }}
        onDelete={async (bill: Bill) => {
          const ok = await confirmDialog({
            title: `Delete ${bill.name}?`,
            description: "Only the bill is removed. Transactions that paid it stay in Spending.",
            confirmLabel: "Delete bill",
          });
          if (!ok) return;
          await deleteBill(bill.id);
          setBillDrawer(null);
          toast.success("Bill deleted", bill.name);
        }}
      />
      <TransactionModal
        isOpen={txDrawer !== null}
        onClose={() => setTxDrawer(null)}
        type={(txDrawer?.type || "expense") as "expense" | "income"}
        initialData={txDrawer}
        asDrawer
        mode="view"
      />
    </div>
  );
};

/* ---------- Pieces ---------- */

const Stat = ({
  label,
  value,
  lines,
  art,
  valueClass = "text-gray-900 dark:text-white",
}: {
  label: string;
  value: string;
  lines: string[];
  art: ReactNode;
  valueClass?: string;
}) => (
  // White frame with an inset blue-to-transparent panel, same as the landing page cards.
  <div className="rounded-2xl border border-gray-100 bg-white p-2.5 dark:border-gray-800 dark:bg-gray-900">
    <div className="flex h-full items-start gap-3.5 rounded-lg bg-linear-to-b from-primary-100/80 to-transparent p-4 dark:from-primary-900/30">
      {art}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</span>
        <span className={`truncate text-2xl font-bold tracking-tight tabular-nums ${valueClass}`}>{value}</span>
        {lines.map((l) => (
          <span key={l} className="text-xs text-gray-500 dark:text-gray-400">
            {l}
          </span>
        ))}
      </div>
    </div>
  </div>
);

const FlowBox = ({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "warn" | "ok";
}) => (
  <div
    className={`flex flex-1 flex-col gap-0.5 rounded-md px-4 py-3 ${
      tone === "warn"
        ? "bg-rose-50 dark:bg-rose-900/20"
        : tone === "ok"
          ? "bg-sky-50 dark:bg-sky-900/20"
          : "bg-gray-50 dark:bg-gray-800/60"
    }`}
  >
    <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</span>
    <span
      className={`text-lg font-bold ${
        tone === "warn"
          ? "text-rose-600 dark:text-rose-400"
          : tone === "ok"
            ? "text-sky-700 dark:text-sky-300"
            : "text-gray-900 dark:text-white"
      }`}
    >
      {value}
    </span>
    <span className="text-xs text-gray-500 dark:text-gray-400">{sub}</span>
  </div>
);

const Breakdown = ({
  pureLabel,
  pure,
  grossLabel,
  gross,
  valueClass,
  barClass,
  cats,
  subs,
  base,
  baseLabel,
  icon,
}: {
  pureLabel: string;
  pure: number;
  grossLabel: string;
  gross: number;
  valueClass: string;
  barClass: string;
  cats: Row[];
  subs: Row[];
  base: number;
  baseLabel: string;
  icon?: ReactNode;
}) => (
  <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-end gap-x-10 gap-y-3 rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
      <div className="flex flex-col gap-1">
        <span className="flex items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400">
          {icon}
          {pureLabel}
        </span>
        <span className={`text-3xl font-bold tracking-tight ${valueClass}`}>{rp(pure)}</span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{grossLabel}</span>
        <span className="text-lg font-semibold text-gray-900 dark:text-white">{rp(gross)}</span>
      </div>
    </div>
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <SummaryTable title="By category" data={cats} base={base} baseLabel={baseLabel} barClass={barClass} />
      <SummaryTable title="By sub category" data={subs} isSubCategory base={base} baseLabel={baseLabel} barClass={barClass} />
    </div>
  </div>
);

const INCOME_COLORS = ["#059669", "#10b981", "#34d399", "#6ee7b7", "#a7f3d0", "#047857", "#065f46", "#14b8a6", "#2dd4bf", "#99f6e4", "#94a3b8"];
const SPENDING_COLORS = ["#3069fe", "#f59e0b", "#10b981", "#a855f7", "#f43f5e", "#06b6d4", "#f97316", "#84cc16", "#ec4899", "#6366f1", "#94a3b8"];

const tooltipStyle = {
  borderRadius: 8,
  border: "1px solid #e5e7eb",
  boxShadow: "0 4px 12px rgb(0 0 0 / 0.06)",
  padding: "8px 12px",
  fontSize: 12,
  fontWeight: 600,
};

const SummaryChart = ({
  title,
  description,
  data,
  palette,
  type = "pie",
}: {
  title: string;
  description?: string;
  data: Row[];
  palette: string[];
  type?: "pie" | "bar";
}) => {
  const all = data
    .filter(([label]) => !label.includes("Switching"))
    .map(([label, value]) => ({ name: label.split(" > ")[1] || label, value }));
  const total = all.reduce((sum, d) => sum + d.value, 0);
  const chartData = all.slice(0, 10);
  const rest = all.slice(10).reduce((sum, d) => sum + d.value, 0);
  if (rest > 0) chartData.push({ name: "Others", value: rest });

  return (
    <div className="flex flex-col rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white">{title}</h3>
      {description && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{description}</p>}

      {chartData.length === 0 ? (
        <EmptyState illustration="chart" title="No data for this period" description="Try another month." />
      ) : (
        <>
          <div className="relative mt-4 h-[280px] w-full">
            {type === "pie" ? (
              <>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xs text-gray-500 dark:text-gray-400">Total</span>
                  <span className="text-xl font-bold text-gray-900 dark:text-white">Rp {short(total)}</span>
                </div>
                <ResponsiveContainer width="100%" height="100%">
                  <RePieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={80}
                      outerRadius={112}
                      paddingAngle={1}
                      dataKey="value"
                      stroke="none"
                      animationDuration={800}
                    >
                      {chartData.map((_, i) => (
                        <Cell key={i} fill={palette[i % palette.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => rp(Number(v))} contentStyle={tooltipStyle} wrapperStyle={{ zIndex: 100 }} />
                  </RePieChart>
                </ResponsiveContainer>
              </>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ReBarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.25)" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#9ca3af" }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#9ca3af" }}
                    tickFormatter={(v) => short(Number(v))}
                    width={48}
                  />
                  <Tooltip cursor={{ fill: "rgba(148,163,184,0.1)" }} formatter={(v) => rp(Number(v))} contentStyle={tooltipStyle} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} animationDuration={800}>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={palette[i % palette.length]} />
                    ))}
                  </Bar>
                </ReBarChart>
              </ResponsiveContainer>
            )}
          </div>

          <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 border-t border-gray-100 pt-4 text-sm sm:grid-cols-2 dark:border-gray-800">
            {chartData.map((d, i) => (
              <li key={d.name} className="flex items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: palette[i % palette.length] }} />
                <span className="flex-1 truncate text-gray-700 dark:text-gray-300">{d.name}</span>
                <span className="text-xs text-gray-500">{total > 0 ? ((d.value / total) * 100).toFixed(0) : 0}%</span>
                <span className="font-semibold text-gray-900 dark:text-white">{rp(d.value)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

const SummaryTable = ({
  title,
  data,
  isSubCategory = false,
  base,
  baseLabel,
  barClass,
}: {
  title: string;
  data: Row[];
  isSubCategory?: boolean;
  base: number;
  baseLabel: string;
  barClass: string;
}) => {
  const { visible: rows, shown, total, hasMore, loadMore } = useLoadMore(data);

  return (
    <section className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3 dark:border-gray-800">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h3>
        {base > 0 && <span className="text-xs text-gray-500">{baseLabel}</span>}
      </div>

      {data.length === 0 ? (
        <p className="flex items-center justify-center gap-2 px-5 py-12 text-sm text-gray-400">
          <Info className="h-4 w-4" />
          No data available for this period
        </p>
      ) : (
        <ul className="divide-y divide-gray-50 dark:divide-gray-800">
          {rows.map(([label, amount]) => {
            const [cat, sub] = label.split(" > ");
            const pct = base > 0 ? (amount / base) * 100 : null;
            const isSwitching = label.includes("Switching");
            return (
              <li key={label} className="flex flex-col gap-1.5 px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                      {isSubCategory ? sub : label}
                      {isSwitching && (
                        <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                          Not counted
                        </span>
                      )}
                    </p>
                    {isSubCategory && <p className="text-xs text-gray-500 dark:text-gray-400">{cat}</p>}
                  </div>
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">{rp(amount)}</span>
                  {pct !== null && <span className="w-14 text-right text-xs text-gray-500">{pct.toFixed(1)}%</span>}
                </div>
                {pct !== null && (
                  <div className="h-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    <div className={`h-full rounded-full ${isSwitching ? "bg-gray-300 dark:bg-gray-600" : barClass}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <LoadMore shown={shown} total={total} hasMore={hasMore} onLoadMore={loadMore} />
    </section>
  );
};
