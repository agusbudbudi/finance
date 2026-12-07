import { useMemo } from "react";
import { useAccountsStore } from "../stores/useAccountsStore";
import { useBudgetStore } from "../stores/useBudgetStore";
import { useCreditCardStore } from "../stores/useCreditCardStore";
import { useFreelanceStore } from "../stores/useFreelanceStore";
import { useExpenseStore } from "../stores/useExpenseStore";
import { useInvestmentStore } from "../stores/useInvestmentStore";
import { useRecurringStore } from "../stores/useRecurringStore";
import { useProfileStore } from "../stores/useProfileStore";
import { CATEGORY_LABELS } from "../utils/constants";
import { billForMonth, dueDateFor } from "../utils/recurring";
import { toLimitKey } from "../utils/categories";
import { cardUsage } from "../utils/creditCard";
import { format } from "date-fns";


export const useDashboardData = (selectedMonth?: string) => {
  const { accounts } = useAccountsStore();
  const { budgets } = useBudgetStore();
  const { cards } = useCreditCardStore();
  const { incomes } = useFreelanceStore();
  const { expenses } = useExpenseStore();
  const { investment } = useInvestmentStore();
  const { subscriptions } = useRecurringStore();
  const { profile } = useProfileStore();

  const todayStr = format(new Date(), "yyyy-MM"); // local month, not UTC
  const currentMonth = selectedMonth || todayStr;
  const isCurrentMonth = currentMonth === todayStr;
  const currentBudget = budgets.find((b) => b.month === currentMonth);

  const activeAccounts = useMemo(
    () => accounts.filter((acc) => acc.isActive),
    [accounts],
  );

  // 1. Expense vs Budget
  const monthlyExpensesList = useMemo(
    () =>
      expenses.filter(
        (e) => e.date.startsWith(currentMonth) && e.type !== "allocation",
      ),
    [expenses, currentMonth],
  );

  const monthlyExpenses = useMemo(
    () => monthlyExpensesList.reduce((sum, e) => sum + e.amount, 0),
    [monthlyExpensesList],
  );

  const budgetLimit = useMemo(
    () =>
      Object.values(currentBudget?.expenses || {}).reduce(
        (sum, cat) => sum + (cat.budget || 0),
        0,
      ),
    [currentBudget],
  );

  const budgetUtilization =
    budgetLimit > 0 ? (monthlyExpenses / budgetLimit) * 100 : 0;

  // Expected month pacing (% of month elapsed)
  const expectedPacing = useMemo(() => {
    if (!isCurrentMonth) return 100;
    const now = new Date();
    const today = now.getDate();
    const daysInMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
    ).getDate();
    return (today / daysInMonth) * 100;
  }, [isCurrentMonth]);

  // 2. Credit Card Usage
  const totalCCSpent = cards.reduce((sum, c) => sum + c.currentMonth.spent, 0);
  const totalCCLimit = cards.reduce((sum, c) => sum + c.creditLimit, 0);
  const ccUtilization =
    totalCCLimit > 0 ? (totalCCSpent / totalCCLimit) * 100 : 0;

  // 3. Investment Progress (12-month projection, same numbers as the Investments page).
  // summary.totalContributed is never filled in (no contribution logging UI), so use the projection.
  const lastProjection = investment?.projections[investment.projections.length - 1];
  const investedTotal = lastProjection?.cumulativeContribution || 0;
  const projectedTotal = lastProjection?.estimatedValue || 0;
  const investmentGrowth =
    projectedTotal > 0 && investedTotal > 0
      ? ((projectedTotal - investedTotal) / investedTotal) * 100
      : 0;
  const monthlyInvestmentContribution = investment?.monthlyContribution || 0;
  const estimatedAnnualReturn = investment?.estimatedAnnualReturn || 0;

  // 4. Income & Savings Rate
  const totalMonthlyIncome = currentBudget?.summary.totalIncome || 0;
  const monthlyFreelanceTotal = useMemo(
    () =>
      incomes
        .filter((i) => i.date.startsWith(currentMonth))
        .reduce((sum, i) => sum + i.amount, 0),
    [incomes, currentMonth],
  );
  // All unallocated side income (a backlog, regardless of month), used by the attention strip.
  const pendingFreelanceIncomes = useMemo(
    () => incomes.filter((i) => i.status === "pending"),
    [incomes],
  );
  // Only the selected month's unallocated side income, used next to that month's total.
  const monthPendingFreelanceCount = useMemo(
    () => pendingFreelanceIncomes.filter((i) => i.date.startsWith(currentMonth)).length,
    [pendingFreelanceIncomes, currentMonth],
  );

  const leftOver = totalMonthlyIncome - monthlyExpenses;
  const savingsRate =
    totalMonthlyIncome > 0
      ? ((totalMonthlyIncome - monthlyExpenses) / totalMonthlyIncome) * 100
      : 0;

  const totalBalance = useMemo(
    () => activeAccounts.reduce((sum, acc) => sum + acc.balance, 0),
    [activeAccounts],
  );
  const netWorth = totalBalance - totalCCSpent;

  // Spending Analytics Data (6 months ending at currentMonth or latest)
  const expenseData = useMemo(() => {
    const months = [...budgets]
      .filter((b) => b.month <= currentMonth)
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);

    return months.map((b) => {
      const monthSpent = expenses
        .filter((e) => e.date.startsWith(b.month) && e.type !== "allocation")
        .reduce((sum, e) => sum + e.amount, 0);

      return {
        month: b.month,
        name: new Date(b.month + "-01T00:00:00").toLocaleDateString("en-US", {
          month: "short",
        }),
        spent: monthSpent,
        earned: b.summary.totalIncome,
      };
    });
  }, [budgets, expenses, currentMonth]);

  // Recurring bills for selected month
  const monthlyRecurring = useMemo(
    () =>
      subscriptions
        .filter((s) => s.month === currentMonth && s.isActive && billForMonth(s, currentMonth).isDue)
        .sort((a, b) => a.dueDay - b.dueDay),
    [subscriptions, currentMonth],
  );

  const unpostedRecurring = useMemo(
    () => monthlyRecurring.filter((s) => s.lastPosted !== currentMonth),
    [monthlyRecurring, currentMonth],
  );

  const billsDueTotal = useMemo(
    () => unpostedRecurring.reduce((s, r) => s + billForMonth(r, currentMonth).amount, 0),
    [unpostedRecurring, currentMonth],
  );

  const totalRecurringMonthly = useMemo(
    () => monthlyRecurring.reduce((s, r) => s + billForMonth(r, currentMonth).amount, 0),
    [monthlyRecurring, currentMonth],
  );

  const insights = useMemo(() => {
    const now = new Date();
    const currentDay = now.getDate();
    const daysInMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
    ).getDate();
    const salaryDay = profile?.salaryDay || 25;

    let daysToPayday = salaryDay - currentDay;
    if (daysToPayday <= 0) {
      daysToPayday = daysInMonth - currentDay + salaryDay;
    }

    const remainingBudget = budgetLimit - monthlyExpenses;
    const dailySafeSpend =
      budgetLimit > 0 ? Math.max(0, remainingBudget / daysToPayday) : 0;

    const emergencyBalance = activeAccounts
      .filter((acc) => acc.purpose === "emergency_fund")
      .reduce((sum, acc) => sum + acc.balance, 0);
    // Months of income the emergency fund covers. Use the month's income when it has a budget,
    // otherwise the salary from the profile, so months without budget data don't show "0.0 mo".
    const bufferBase = totalMonthlyIncome > 0 ? totalMonthlyIncome : profile?.monthlySalary || 0;
    const monthsBuffer = bufferBase > 0 ? emergencyBalance / bufferBase : 0;

    const salaryAccount = activeAccounts.find((acc) => acc.isSalaryAccount);
    const salaryBank = salaryAccount?.bank || profile?.salaryBank || null;

    return {
      daysToPayday,
      dailySafeSpend,
      emergencyBalance,
      monthsBuffer,
      salaryBank,
      salaryDay,
    };
  }, [profile, budgetLimit, monthlyExpenses, activeAccounts, totalMonthlyIncome]);

  // Previous month comparison
  const prevMonth = useMemo(() => {
    const [yr, mo] = currentMonth.split("-").map(Number);
    const d = new Date(yr, mo - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, [currentMonth]);

  const prevMonthExpenses = useMemo(
    () =>
      expenses
        .filter((e) => e.date.startsWith(prevMonth) && e.type !== "allocation")
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses, prevMonth],
  );

  // Normalized spending per category, merged with budget limits
  const spendingByCategory = useMemo(() => {
    const totals = new Map<string, number>();
    monthlyExpensesList.forEach((e) => {
      const normKey = toLimitKey(e.category);
      totals.set(normKey, (totals.get(normKey) || 0) + e.amount);
    });

    const budgetEntries = currentBudget?.expenses || {};
    const allKeys = new Set<string>([
      ...totals.keys(),
      ...Object.keys(budgetEntries).filter(
        (k) => (budgetEntries[k]?.budget || 0) > 0,
      ),
    ]);

    return [...allKeys]
      .map((key) => {
        const amount = totals.get(key) || 0;
        const budget = budgetEntries[key]?.budget || 0;
        return {
          key,
          label: CATEGORY_LABELS[key] ?? key,
          amount,
          budget,
        };
      })
      .filter((c) => c.amount > 0 || c.budget > 0)
      .sort((a, b) => b.amount - a.amount || b.budget - a.budget);
  }, [monthlyExpensesList, currentBudget]);

  const overBudgetCategories = useMemo(
    () =>
      spendingByCategory.filter((c) => c.budget > 0 && c.amount > c.budget),
    [spendingByCategory],
  );

  const allocations = currentBudget?.allocations || [];
  const pendingAllocations = allocations.filter((a) => !a.isCompleted);
  const completedAllocationsCount = allocations.length - pendingAllocations.length;
  const pendingAllocationsTotal = pendingAllocations.reduce(
    (s, a) => s + a.amount,
    0,
  );

  // Credit cards with days until next payment due date
  const creditCards = useMemo(() => {
    const now = new Date();
    const todayMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    return cards.map((c) => {
      const usage = cardUsage(c);
      // Clamp the due day to the month length (e.g. day 31 in a 30-day month).
      const dueDay = c.billingCycle?.dueDate || 1;
      let due = new Date(dueDateFor(format(now, "yyyy-MM"), dueDay) + "T00:00:00");
      if (due < todayMidnight) {
        const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        due = new Date(dueDateFor(format(next, "yyyy-MM"), dueDay) + "T00:00:00");
      }
      const daysToDue = Math.round(
        (due.getTime() - todayMidnight.getTime()) / 86400000,
      );
      return {
        id: c.id,
        name: c.cardName,
        bank: c.bank,
        lastFourDigits: c.lastFourDigits,
        // What the card owes (open cycle + unpaid statements), so it matches the limit left.
        spent: usage.outstanding,
        available: usage.available,
        limit: c.creditLimit,
        dueDateDay: c.billingCycle?.dueDate || 1,
        utilization: usage.utilization * 100,
        daysToDue,
      };
    });
  }, [cards]);

  const nearestDueCard = useMemo(() => {
    if (creditCards.length === 0) return null;
    return [...creditCards].sort((a, b) => a.daysToDue - b.daysToDue)[0];
  }, [creditCards]);

  return {
    currentMonth,
    isCurrentMonth,
    prevMonth,
    monthlyIncome: totalMonthlyIncome,
    monthlyFreelanceTotal,
    pendingFreelanceIncomes,
    monthPendingFreelanceCount,
    prevMonthExpenses,
    spendingByCategory,
    overBudgetCategories,
    allocations,
    pendingAllocations,
    completedAllocationsCount,
    pendingAllocationsTotal,
    creditCards,
    nearestDueCard,
    billsDueTotal,
    totalRecurringMonthly,
    monthlyRecurringCount: monthlyRecurring.length,
    totalCCLimit,
    accounts: activeAccounts,
    allAccountsCount: accounts.length,
    currentBudget,
    monthlyExpenses,
    monthlyExpensesCount: monthlyExpensesList.length,
    budgetLimit,
    budgetUtilization,
    expectedPacing,
    leftOver,
    totalCCSpent,
    ccUtilization,
    investedTotal,
    projectedTotal,
    investmentGrowth,
    monthlyInvestmentContribution,
    estimatedAnnualReturn,
    savingsRate,
    totalBalance,
    netWorth,
    expenseData,
    unpostedRecurring,
    insights,
    profile,
  };
};
