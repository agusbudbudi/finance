import type { Account } from "../types/account";
import type { Investment } from "../types/investment";
import type { SimpleTransaction } from "../types/simpleTransaction";
import type { StatementBalance } from "../stores/useStatementStore";
import { currentBalance, resolveAccount } from "./accountBalance";
import { isNotCounted } from "./simpleFlows";

export type InvestmentActivityKind = "deposit" | "withdrawal" | "return";

export interface InvestmentTxActivity {
  id: string;
  date: string;
  month: string;
  kind: InvestmentActivityKind;
  title: string;
  subtitle: string;
  amount: number;
  bankLabel: string;
  tx: SimpleTransaction;
}

export interface InvestmentAccountRow {
  account: Account;
  balance: number | null;
}

export const isInvestmentAccount = (account: Account): boolean =>
  account.purpose === "investment" ||
  (account.type === "investment" && account.purpose !== "emergency_fund");

export const summarizeSimpleInvestments = ({
  accounts,
  statements,
  transactions,
  investment,
  month,
}: {
  accounts: Account[];
  statements: StatementBalance[];
  transactions: SimpleTransaction[];
  investment: Investment | null;
  month: string;
}) => {
  const investmentAccounts: InvestmentAccountRow[] = accounts
    .filter(isInvestmentAccount)
    .map((account) => ({
      account,
      balance: currentBalance(account, accounts, transactions, statements),
    }))
    .sort((a, b) => (b.balance ?? -1) - (a.balance ?? -1));

  const knownAccounts = investmentAccounts.filter((r) => r.balance !== null);
  const accountsBalance = knownAccounts.reduce((sum, r) => sum + (r.balance ?? 0), 0);
  const investmentAccountIds = new Set(investmentAccounts.map((r) => r.account.id));

  const activities: InvestmentTxActivity[] = [];
  let monthTxContributed = 0;
  let monthReturns = 0;
  let allTimeReturns = 0;
  let allTimeDeposits = 0;
  let allTimeWithdrawals = 0;

  for (const t of transactions) {
    const txMonth = t.date.slice(0, 7);
    if ((t.type || "expense") === "income") {
      if (t.category === "Investment" && !isNotCounted(t)) {
        const toAcc = resolveAccount(accounts, t.toBank);
        allTimeReturns += t.amount;
        if (txMonth === month) monthReturns += t.amount;
        activities.push({
          id: t.id,
          date: t.date,
          month: txMonth,
          kind: "return",
          title: t.description || t.subCategory || "Investment return",
          subtitle: `${t.subCategory || "Return"}${toAcc ? ` · ${toAcc.name}` : t.toBank ? ` · ${t.toBank}` : ""}`,
          amount: t.amount,
          bankLabel: toAcc?.name || t.toBank || "Investment",
          tx: t,
        });
      }
      continue;
    }

    const fromAcc = resolveAccount(accounts, t.fromBank);
    const toAcc = resolveAccount(accounts, t.toBank);
    const fromIsInv = !!fromAcc && investmentAccountIds.has(fromAcc.id);
    const toIsInv = !!toAcc && investmentAccountIds.has(toAcc.id);

    if (toIsInv && !fromIsInv) {
      allTimeDeposits += t.amount;
      if (txMonth === month) monthTxContributed += t.amount;
      activities.push({
        id: t.id,
        date: t.date,
        month: txMonth,
        kind: "deposit",
        title: t.description || `Transfer to ${toAcc.name}`,
        subtitle: `${fromAcc?.name || t.fromBank || "Account"} → ${toAcc.name}`,
        amount: t.amount,
        bankLabel: toAcc.name,
        tx: t,
      });
    } else if (fromIsInv && !toIsInv) {
      allTimeWithdrawals += t.amount;
      activities.push({
        id: t.id,
        date: t.date,
        month: txMonth,
        kind: "withdrawal",
        title: t.description || `Withdrawal from ${fromAcc.name}`,
        subtitle: `${fromAcc.name} → ${toAcc?.name || t.toBank || t.category}`,
        amount: t.amount,
        bankLabel: fromAcc.name,
        tx: t,
      });
    }
  }

  activities.sort((a, b) => b.date.localeCompare(a.date));

  const manualContributions = [...(investment?.contributions ?? [])].sort((a, b) =>
    b.contributedAt.localeCompare(a.contributedAt),
  );
  const manualContributedTotal = manualContributions.reduce((sum, c) => sum + c.amount, 0);
  const monthManualContributed = manualContributions
    .filter((c) => c.month === month)
    .reduce((sum, c) => sum + c.amount, 0);

  const monthContributed = monthTxContributed + monthManualContributed;
  const hasTrackedPortfolio = knownAccounts.length > 0 || manualContributedTotal > 0;
  const currentPortfolioValue =
    knownAccounts.length > 0 ? accountsBalance : manualContributedTotal;

  const projections = investment?.projections ?? [];
  const lastProjection = projections[projections.length - 1];
  const plannedPrincipal = lastProjection?.cumulativeContribution ?? 0;
  const projectedTotal = lastProjection?.estimatedValue ?? 0;
  const horizonMonths = investment?.horizonMonths || projections.length || 12;
  const investmentGrowth =
    projectedTotal > 0 && plannedPrincipal > 0
      ? ((projectedTotal - plannedPrincipal) / plannedPrincipal) * 100
      : 0;

  return {
    investmentAccounts,
    knownAccountsCount: knownAccounts.length,
    accountsBalance,
    hasTrackedPortfolio,
    currentPortfolioValue,
    monthContributed,
    monthTxContributed,
    monthManualContributed,
    monthReturns,
    allTimeReturns,
    allTimeNetTransferred: allTimeDeposits - allTimeWithdrawals,
    activities,
    manualContributions,
    manualContributedTotal,
    plannedPrincipal,
    projectedTotal,
    horizonMonths,
    investmentGrowth,
  };
};
