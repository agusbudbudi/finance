import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Percent,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useInvestmentStore } from "../stores/useInvestmentStore";
import { useAccountsStore } from "../stores/useAccountsStore";
import { useStatementStore } from "../stores/useStatementStore";
import { useSimpleTransactionStore } from "../stores/useSimpleTransactionStore";
import type { Account } from "../types/account";
import type { InvestmentContribution, InvestmentProjection } from "../types/investment";
import type { SimpleTransaction } from "../types/simpleTransaction";
import { summarizeSimpleInvestments } from "../utils/simpleInvestment";
import { formatCurrency } from "../utils/formatters";
import { plural } from "../utils/plural";
import { useSubmitting } from "../hooks/useSubmitting";
import { useSimpleModeConfig } from "../hooks/useSimpleModeConfig";
import { InvestmentsArt } from "../components/dashboard/HeroArt";
import { BankLogo } from "../components/common/BankLogo";
import { Button, buttonClass, headerActionClass } from "../components/common/Button";
import { confirmDialog } from "../components/common/ConfirmDialog";
import { DatePicker } from "../components/common/DatePicker";
import { Drawer } from "../components/common/Drawer";
import { EmptyState } from "../components/common/EmptyState";
import { MobileActionBar, PageHeader } from "../components/common/layout";
import { MonthSelector } from "../components/common/MonthSelector";
import { SegmentedControl } from "../components/common/SegmentedControl";
import { Select } from "../components/common/Select";
import { StatusBadge } from "../components/common/StatusBadge";
import { toast } from "../components/common/Toast";
import { MoneyInput, errorClass, inputClass, labelClass } from "../components/common/form";
import { SimpleAccountDrawer, type AccountPayload } from "../components/simple-mode/SimpleAccountDrawer";
import { TransactionModal } from "../components/simple-mode/TransactionModal";

const BRAND = "#3069fe";
const monthShort = (m: string) => format(parseISO(`${m}-01`), "MMM yy");
const compact = (v: number) =>
  v === 0
    ? "0"
    : v >= 1_000_000_000
      ? `${(v / 1_000_000_000).toFixed(1)}B`
      : v >= 1_000_000
        ? `${(v / 1_000_000).toFixed(1)}M`
        : `${Math.round(v / 1000)}K`;

const HORIZON_OPTIONS = [
  { value: "12", label: "1 year (12 months)" },
  { value: "24", label: "2 years (24 months)" },
  { value: "36", label: "3 years (36 months)" },
  { value: "60", label: "5 years (60 months)" },
];

const PRODUCT_TYPES = [
  { value: "Mutual fund", label: "Mutual fund" },
  { value: "Stocks", label: "Stocks" },
  { value: "Bonds / SBN", label: "Bonds / SBN" },
  { value: "ETF", label: "ETF" },
  { value: "Gold", label: "Gold" },
  { value: "Crypto", label: "Crypto" },
  { value: "Other", label: "Other" },
];

const horizonLabel = (months: number) =>
  months % 12 === 0 ? `${months / 12} yr` : `${months} mo`;

const ProjectionTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: InvestmentProjection }[];
}) => {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const gain = p.estimatedValue - p.cumulativeContribution;
  return (
    <div className="min-w-48 rounded-lg border border-gray-100 bg-white p-3 text-xs shadow-[0_8px_24px_-6px_rgba(9,21,51,0.18)] dark:border-gray-800 dark:bg-gray-900">
      <p className="mb-2 font-semibold text-gray-900 dark:text-white">
        {format(parseISO(`${p.month}-01`), "MMMM yyyy")}
      </p>
      <div className="space-y-1.5">
        <p className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
            <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: BRAND }} />
            Projected value
          </span>
          <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
            {formatCurrency(p.estimatedValue)}
          </span>
        </p>
        <p className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
            <span className="h-0 w-3 border-t-2 border-dashed border-gray-400" />
            Principal
          </span>
          <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
            {formatCurrency(p.cumulativeContribution)}
          </span>
        </p>
        <p className="flex items-center justify-between gap-4 border-t border-gray-100 pt-1.5 dark:border-gray-800">
          <span className="text-gray-500 dark:text-gray-400">Est. gain</span>
          <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
            +{formatCurrency(Math.max(0, gain))}
          </span>
        </p>
      </div>
    </div>
  );
};

export const SimpleInvestmentsPage = () => {
  const { investment, updateConfig, addContribution, deleteContribution, updateProjections } =
    useInvestmentStore();
  const { accounts, updateAccount, deleteAccount } = useAccountsStore();
  const statements = useStatementStore((s) => s.statements);
  const transactions = useSimpleTransactionStore((s) => s.transactions);
  const { config } = useSimpleModeConfig();

  const [month, setMonth] = useState(format(new Date(), "yyyy-MM"));
  const [activityFilter, setActivityFilter] = useState<"all" | "transactions" | "manual">("all");
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const [accountDrawer, setAccountDrawer] = useState<{ account: Account; mode: "view" | "edit" } | null>(null);
  const [txDrawer, setTxDrawer] = useState<SimpleTransaction | null>(null);

  // Plan form state
  const [initialPortfolio, setInitialPortfolio] = useState(0);
  const [contribution, setContribution] = useState(0);
  const [returnPct, setReturnPct] = useState("0");
  const [startMonth, setStartMonth] = useState(format(new Date(), "yyyy-MM"));
  const [horizonMonths, setHorizonMonths] = useState(12);
  const [custodian, setCustodian] = useState("");
  const [returnError, setReturnError] = useState<string | null>(null);
  const { busy: savingPlan, submit } = useSubmitting();

  // Manual contribution drawer state
  const [contribOpen, setContribOpen] = useState(false);
  const [contribDate, setContribDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [contribAmount, setContribAmount] = useState(0);
  const [contribType, setContribType] = useState("Mutual fund");
  const [contribProduct, setContribProduct] = useState("");
  const [contribError, setContribError] = useState<string | null>(null);
  const [savingContrib, setSavingContrib] = useState(false);

  useEffect(() => {
    updateProjections();
  }, [updateProjections]);

  const savedContribution = investment?.monthlyContribution ?? 0;
  const savedReturn = investment?.estimatedAnnualReturn ?? 0;
  const savedStartMonth = investment?.startMonth ?? format(new Date(), "yyyy-MM");
  const savedHorizon = investment?.horizonMonths ?? 12;
  const savedInitial = investment?.initialPortfolio ?? 0;
  const savedCustodian = investment?.custodian ?? "";

  useEffect(() => {
    setContribution(savedContribution);
    setReturnPct(String(+(savedReturn * 100).toFixed(2)));
    setStartMonth(savedStartMonth);
    setHorizonMonths(savedHorizon);
    setInitialPortfolio(savedInitial);
    setCustodian(savedCustodian);
  }, [savedContribution, savedReturn, savedStartMonth, savedHorizon, savedInitial, savedCustodian]);

  const data = useMemo(
    () =>
      summarizeSimpleInvestments({
        accounts,
        statements,
        transactions,
        investment,
        month,
      }),
    [accounts, statements, transactions, investment, month],
  );

  if (!investment) {
    return (
      <div className="py-20 text-center text-sm text-gray-500 dark:text-gray-400">
        Loading investment data…
      </div>
    );
  }

  const projections = investment.projections ?? [];
  const last = projections[projections.length - 1];
  const projectedValue = last?.estimatedValue ?? 0;
  const projectedPrincipal = last?.cumulativeContribution ?? 0;
  const projectedGain = projectedValue - projectedPrincipal;
  const projectedGainPct =
    projectedPrincipal > 0 ? (projectedGain / projectedPrincipal) * 100 : 0;

  const startLabel = format(parseISO(`${investment.startMonth}-01`), "MMMM yyyy");
  const parsedReturn = parseFloat(returnPct);
  const isDirty =
    contribution !== savedContribution ||
    initialPortfolio !== savedInitial ||
    startMonth !== savedStartMonth ||
    horizonMonths !== savedHorizon ||
    custodian.trim() !== savedCustodian.trim() ||
    Math.abs(parsedReturn / 100 - savedReturn) > 1e-9;

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isNaN(parsedReturn) || parsedReturn < 0 || parsedReturn > 100) {
      setReturnError("Enter a return between 0 and 100%");
      return;
    }
    setReturnError(null);
    await updateConfig(contribution, parsedReturn / 100, {
      startMonth,
      horizonMonths,
      initialPortfolio,
      custodian: custodian.trim(),
    });
    toast.success(
      "Investment plan updated",
      `${formatCurrency(contribution)} / month · ${parsedReturn}% / yr`,
    );
  };

  const handleAddContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (contribAmount <= 0) {
      setContribError("Enter an amount greater than 0");
      return;
    }
    setContribError(null);
    setSavingContrib(true);
    try {
      const entry: InvestmentContribution = {
        id: `inv_${Date.now()}`,
        month: contribDate.slice(0, 7),
        amount: contribAmount,
        contributedAt: contribDate,
        type: contribType,
        product: contribProduct.trim() || contribType,
      };
      await addContribution(entry);
      toast.success("Contribution logged", `${formatCurrency(contribAmount)} · ${entry.product}`);
      setContribAmount(0);
      setContribProduct("");
      setContribOpen(false);
    } finally {
      setSavingContrib(false);
    }
  };

  const handleDeleteContribution = async (c: InvestmentContribution) => {
    const ok = await confirmDialog({
      title: `Delete ${c.product} contribution?`,
      description: `Removes this ${formatCurrency(c.amount)} manual entry from ${format(parseISO(c.contributedAt), "d MMM yyyy")}.`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    await deleteContribution(c.id);
    toast.success("Contribution deleted", c.product);
  };

  const monthPlanPct =
    savedContribution > 0 ? Math.min((data.monthContributed / savedContribution) * 100, 100) : 0;

  const handleSaveAccount = async (payload: AccountPayload, id?: string) => {
    if (!id) return;
    await updateAccount(id, payload);
    toast.success("Account updated", payload.name);
  };

  const handleDeleteAccount = async (account: Account) => {
    const ok = await confirmDialog({
      title: `Delete ${account.name}?`,
      description:
        "Transactions and imported statements stay; they just won't count toward an account until one uses this bank name again. This can't be undone.",
      confirmLabel: "Delete account",
    });
    if (!ok) return;
    await deleteAccount(account.id);
    setAccountDrawer(null);
    toast.success("Account deleted", account.name);
  };

  const openContribDrawer = () => {
    setAccountDrawer(null);
    setTxDrawer(null);
    setContribError(null);
    setContribOpen(true);
  };

  const openAccountView = (account: Account) => {
    setContribOpen(false);
    setTxDrawer(null);
    setAccountDrawer({ account, mode: "view" });
  };

  const openTxDrawer = (tx: SimpleTransaction) => {
    setContribOpen(false);
    setAccountDrawer(null);
    setTxDrawer(tx);
  };

  const displayedCustodian =
    savedCustodian.trim() ||
    (data.investmentAccounts.length > 0
      ? data.investmentAccounts.map((r) => r.account.name).join(", ")
      : "Not set");

  const hasChartSeries = savedContribution > 0 || savedInitial > 0;

  const drawerEl = (
    <>
      <SimpleAccountDrawer
        isOpen={accountDrawer !== null}
        onClose={() => setAccountDrawer(null)}
        account={accountDrawer?.account ?? null}
        mode={accountDrawer?.mode ?? "view"}
        onModeChange={(next) =>
          setAccountDrawer((prev) => (prev ? { ...prev, mode: next } : null))
        }
        month={month}
        bankSuggestions={config?.banks ?? []}
        onSave={handleSaveAccount}
        onDelete={handleDeleteAccount}
      />
      <Drawer
        isOpen={contribOpen}
        onClose={() => setContribOpen(false)}
        title="Log contribution"
        closeOnEscape
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setContribOpen(false)}
            className={buttonClass("secondary", "lg", "flex-1")}
          >
            Cancel
          </button>
          <Button
            type="submit"
            form="simple-contribution-form"
            loading={savingContrib}
            className="flex-[2]"
          >
            Save entry
          </Button>
        </div>
      }
    >
      <form
        id="simple-contribution-form"
        onSubmit={handleAddContribution}
        className="flex flex-col gap-4"
      >
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Use this for external platforms not linked in Accounts. Transfers to a tagged
          investment account already count automatically.
        </p>
        <div>
          <label htmlFor="sc-amount" className={labelClass}>
            Amount
          </label>
          <MoneyInput
            id="sc-amount"
            value={contribAmount}
            onChange={(v) => {
              setContribAmount(v);
              setContribError(null);
            }}
          />
          {contribError && <p className={errorClass}>{contribError}</p>}
        </div>
        <div>
          <label htmlFor="sc-date" className={labelClass}>
            Date
          </label>
          <DatePicker
            id="sc-date"
            value={contribDate}
            onChange={(v) => setContribDate(v || format(new Date(), "yyyy-MM-dd"))}
          />
        </div>
        <div>
          <label htmlFor="sc-type" className={labelClass}>
            Asset type
          </label>
          <Select
            id="sc-type"
            value={contribType}
            onChange={setContribType}
            options={PRODUCT_TYPES}
            searchable={false}
          />
        </div>
        <div>
          <label htmlFor="sc-product" className={labelClass}>
            Product / Platform
          </label>
          <input
            id="sc-product"
            value={contribProduct}
            onChange={(e) => setContribProduct(e.target.value)}
            placeholder="e.g. Bibit Reksa Dana Pasar Uang"
            className={inputClass}
          />
        </div>
      </form>
    </Drawer>
    <TransactionModal
      isOpen={txDrawer !== null}
      onClose={() => setTxDrawer(null)}
      type={(txDrawer?.type || "expense") as "expense" | "income"}
      initialData={txDrawer}
      asDrawer
      mode="view"
    />
    </>
  );

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-8 @container">
        <PageHeader
          title="Investments"
          description="Tracked from your investment accounts & transfers, with compounding projection."
          actions={
            <>
              <MonthSelector value={month} onChange={setMonth} />
              <button
                type="button"
                onClick={openContribDrawer}
                className={headerActionClass()}
              >
                <Plus className="h-4 w-4" />
                Log contribution
              </button>
            </>
          }
        />

      {/* Top Position & Monthly Progress */}
      <section
        aria-label="Investment summary"
        className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <InvestmentsArt size={52} />
            <div className="min-w-0 flex-1">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Projected value in {horizonLabel(data.horizonMonths)}
              </span>
              <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
                {formatCurrency(projectedValue)}
              </p>
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                <span>from {formatCurrency(projectedPrincipal)} principal</span>
                {projectedGain > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300">
                    <TrendingUp className="h-3 w-3" />+{projectedGainPct.toFixed(1)}%
                  </span>
                )}
              </p>
            </div>
          </div>

          {savedContribution > 0 && (
            <div className="rounded-md bg-gray-50 px-3.5 py-2.5 dark:bg-gray-800/60">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-gray-600 dark:text-gray-300">
                  {format(parseISO(`${month}-01`), "MMMM")} contributions vs plan
                </span>
                <span className="font-semibold text-gray-900 tabular-nums dark:text-white">
                  {formatCurrency(data.monthContributed)} / {formatCurrency(savedContribution)}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                <div
                  className={`h-full rounded-full transition-all ${
                    data.monthContributed >= savedContribution
                      ? "bg-emerald-500"
                      : "bg-primary-500"
                  }`}
                  style={{ width: `${monthPlanPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-gray-100 pt-5 @3xl:border-l @3xl:border-t-0 @3xl:pl-8 @3xl:pt-0 dark:border-gray-800">
          <Link
            to="/simple/accounts"
            className="flex flex-col gap-0.5 rounded-md p-2 -m-2 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/40"
          >
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              {data.investmentAccounts.length > 0 ? "Tracked portfolio" : "Logged portfolio"}
            </span>
            <span className="text-base font-bold text-primary-600 tabular-nums md:text-lg dark:text-primary-400">
              {formatCurrency(Math.round(data.currentPortfolioValue))}
            </span>
            <span className="text-[11px] text-gray-400">
              {data.investmentAccounts.length > 0
                ? `${plural(data.investmentAccounts.length, "investment account")}`
                : `${plural(data.manualContributions.length, "manual entry")}`}
            </span>
          </Link>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Monthly plan
            </span>
            <span className="text-base font-bold text-gray-900 tabular-nums md:text-lg dark:text-white">
              {formatCurrency(savedContribution)}
            </span>
            <span className="text-[11px] text-gray-400">
              {+(savedReturn * 100).toFixed(2)}% est. return / yr
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Investment income
            </span>
            <span className="text-base font-bold text-emerald-600 tabular-nums md:text-lg dark:text-emerald-400">
              {formatCurrency(data.allTimeReturns)}
            </span>
            <span className="text-[11px] text-gray-400">
              {data.monthReturns > 0
                ? `+${formatCurrency(data.monthReturns)} in ${format(parseISO(`${month}-01`), "MMM")}`
                : "Dividends, gain & interest"}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Est. interest ({horizonLabel(data.horizonMonths)})
            </span>
            <span className="text-base font-bold text-emerald-600 tabular-nums md:text-lg dark:text-emerald-400">
              {formatCurrency(Math.max(0, projectedGain))}
            </span>
            <span className="text-[11px] text-gray-400">projected compounding</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        {/* Left column: Projection + Accounts & Activity */}
        <div className="space-y-5 lg:col-span-2">
          {/* Projection chart */}
          <section
            aria-label={`${data.horizonMonths}-month projection`}
            className="rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                  {data.horizonMonths}-month projection
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Monthly compounding from {startLabel}
                  {savedInitial > 0 ? ` · starting with ${formatCurrency(savedInitial)}` : ""}.
                </p>
              </div>
              <div
                className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400"
                aria-hidden="true"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: BRAND }} />
                  Projected value
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 border-t-2 border-dashed border-gray-400" />
                  Principal
                </span>
              </div>
            </div>

            {hasChartSeries ? (
              <div className="mt-4 h-64 w-full text-gray-400">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={projections}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="simple-inv-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={BRAND} stopOpacity={0.16} />
                        <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      className="stroke-gray-100 dark:stroke-gray-800"
                    />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "currentColor" }}
                      tickFormatter={monthShort}
                      interval="preserveStartEnd"
                      minTickGap={24}
                      dy={6}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "currentColor" }}
                      tickFormatter={compact}
                      width={44}
                    />
                    <Tooltip
                      content={<ProjectionTooltip />}
                      cursor={{ stroke: "currentColor", strokeWidth: 1, strokeDasharray: "3 3" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulativeContribution"
                      name="Principal"
                      stroke="#9ca3af"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      fill="none"
                      dot={false}
                      activeDot={{
                        r: 4,
                        strokeWidth: 2,
                        className: "stroke-white dark:stroke-gray-900",
                      }}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="estimatedValue"
                      name="Projected value"
                      stroke={BRAND}
                      strokeWidth={2}
                      fill="url(#simple-inv-area)"
                      dot={false}
                      activeDot={{
                        r: 5,
                        strokeWidth: 2,
                        className: "stroke-white dark:stroke-gray-900",
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="mt-4 flex h-64 items-center justify-center rounded-md bg-gray-50/60 dark:bg-gray-800/30">
                <EmptyState
                  illustration="chart"
                  title="No investment plan set"
                  description="Set a starting capital or monthly contribution in the plan to preview growth."
                />
              </div>
            )}

            {projections.length > 0 && hasChartSeries && (
              <div className="mt-4 border-t border-gray-100 pt-3 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setShowTable((v) => !v)}
                  aria-expanded={showTable}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${showTable ? "rotate-180" : ""}`}
                  />
                  {showTable ? "Hide" : "Show"} monthly breakdown
                </button>
                {showTable && (
                  <div className="mt-3 max-h-72 overflow-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-gray-100 text-gray-500 dark:border-gray-800 dark:text-gray-400">
                          <th className="py-2 pr-3 font-medium">Month</th>
                          <th className="py-2 pr-3 text-right font-medium">Principal</th>
                          <th className="py-2 pr-3 text-right font-medium">Projected value</th>
                          <th className="py-2 text-right font-medium">Est. gain</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50 tabular-nums dark:divide-gray-800">
                        {projections.map((p) => (
                          <tr key={p.month} className="text-gray-900 dark:text-white">
                            <td className="py-2 pr-3">
                              {format(parseISO(`${p.month}-01`), "MMM yyyy")}
                            </td>
                            <td className="py-2 pr-3 text-right">
                              {formatCurrency(p.cumulativeContribution)}
                            </td>
                            <td className="py-2 pr-3 text-right font-semibold">
                              {formatCurrency(p.estimatedValue)}
                            </td>
                            <td className="py-2 text-right text-emerald-600 dark:text-emerald-400">
                              +{formatCurrency(Math.max(0, p.estimatedValue - p.cumulativeContribution))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Investment Accounts & Activity */}
          <section
            aria-label="Investment accounts and activity"
            className="space-y-5 rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
          >
            {/* Linked Investment Accounts */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                    Investment accounts
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Accounts marked as Investment account in Accounts.
                  </p>
                </div>
                <Link
                  to="/simple/accounts"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
                >
                  Manage
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {data.investmentAccounts.length === 0 ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-gray-200 px-4 py-3 text-xs dark:border-gray-800">
                  <span className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                    <Wallet className="h-4 w-4 text-gray-400" />
                    No RDN or investment account tagged yet. Add one in Accounts to track live balance &amp; transfers.
                  </span>
                  <Link
                    to="/simple/accounts"
                    className="font-semibold text-primary-600 hover:underline dark:text-primary-400"
                  >
                    Open Accounts →
                  </Link>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
                  {data.investmentAccounts.map(({ account, balance }) => (
                    <li key={account.id}>
                      <button
                        type="button"
                        onClick={() => openAccountView(account)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <BankLogo name={account.bank} size={28} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {account.name}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{account.bank}</p>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                          {balance === null ? (
                            <span className="text-xs font-normal text-gray-400">No anchor</span>
                          ) : (
                            formatCurrency(Math.round(balance))
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Activity Feed (Transfers + Returns + Manual Logs) */}
            <div className="border-t border-gray-100 pt-5 dark:border-gray-800">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                    Investment activity
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Transfers to investment accounts, dividends/returns, and manual logs.
                  </p>
                </div>
                <SegmentedControl
                  mode="tabs"
                  size="sm"
                  className="!w-fit"
                  aria-label="Filter investment activity"
                  value={activityFilter}
                  onChange={setActivityFilter}
                  options={[
                    { value: "all", label: "All" },
                    { value: "transactions", label: `Transactions (${data.activities.length})` },
                    { value: "manual", label: `Manual (${data.manualContributions.length})` },
                  ]}
                />
              </div>

              {(() => {
                const showTx = activityFilter !== "manual";
                const showManual = activityFilter !== "transactions";
                const allTxItems = showTx ? data.activities : [];
                const allManualItems = showManual ? data.manualContributions : [];
                const totalCount = allTxItems.length + allManualItems.length;

                if (totalCount === 0) {
                  return (
                    <p className="py-6 text-center text-xs text-gray-400">
                      No investment transfers, returns, or manual entries yet.
                    </p>
                  );
                }

                const limit = showAllActivity ? totalCount : 5;
                const txItems = allTxItems.slice(0, limit);
                const manualItems = allManualItems.slice(0, Math.max(0, limit - txItems.length));

                return (
                  <>
                  <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
                    {txItems.map((act) => {
                      const isReturn = act.kind === "return";
                      const isWithdrawal = act.kind === "withdrawal";
                      return (
                        <li key={`tx-${act.id}`}>
                          <button
                            type="button"
                            onClick={() => openTxDrawer(act.tx)}
                            className="-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                                  isReturn
                                    ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                                    : isWithdrawal
                                      ? "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
                                      : "bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-400"
                                }`}
                              >
                                {isWithdrawal ? (
                                  <ArrowUpRight className="h-4 w-4" />
                                ) : (
                                  <ArrowDownLeft className="h-4 w-4" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                                  {act.title}
                                </p>
                                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                                  {format(parseISO(act.date), "d MMM yyyy")} · {act.subtitle}
                                </p>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <StatusBadge
                                tone={isReturn ? "success" : isWithdrawal ? "warning" : "info"}
                                size="sm"
                              >
                                {isReturn ? "Return" : isWithdrawal ? "Withdraw" : "Top up"}
                              </StatusBadge>
                              <span
                                className={`text-sm font-semibold tabular-nums ${
                                  isWithdrawal
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {isWithdrawal ? "-" : "+"}
                                {formatCurrency(act.amount)}
                              </span>
                            </div>
                          </button>
                        </li>
                      );
                    })}

                    {manualItems.map((c) => (
                      <li
                        key={`man-${c.id}`}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                            <TrendingUp className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {c.product}
                            </p>
                            <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                              {format(parseISO(c.contributedAt), "d MMM yyyy")} · {c.type} · Manual
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                            +{formatCurrency(c.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteContribution(c)}
                            aria-label={`Delete ${c.product} contribution`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {totalCount > 5 && (
                    <div className="mt-3 border-t border-gray-100 pt-3 dark:border-gray-800">
                      <button
                        type="button"
                        onClick={() => setShowAllActivity((v) => !v)}
                        className="text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
                      >
                        {showAllActivity ? "Show fewer" : `Show all (${totalCount})`}
                      </button>
                    </div>
                  )}
                  </>
                );
              })()}
            </div>
          </section>
        </div>

        {/* Right column: Plan Settings + Strategy */}
        <div className="space-y-5">
          <form
            onSubmit={submit(handleSavePlan)}
            aria-label="Investment plan"
            className="space-y-4 rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
          >
            <div>
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                Projection plan
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Changes recalculate the curve and Summary outlook.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sinv-initial" className={labelClass}>
                  Starting capital
                </label>
                {data.accountsBalance > 0 && initialPortfolio !== Math.round(data.accountsBalance) && (
                  <button
                    type="button"
                    onClick={() => setInitialPortfolio(Math.round(data.accountsBalance))}
                    className="mb-1 text-[11px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
                  >
                    Use account balance
                  </button>
                )}
              </div>
              <MoneyInput
                id="sinv-initial"
                value={initialPortfolio}
                onChange={setInitialPortfolio}
              />
            </div>

            <div>
              <label htmlFor="sinv-contribution" className={labelClass}>
                Monthly contribution
              </label>
              <MoneyInput
                id="sinv-contribution"
                value={contribution}
                onChange={setContribution}
              />
            </div>

            <div>
              <label htmlFor="sinv-return" className={labelClass}>
                Expected annual return
              </label>
              <div
                className={`flex h-11 items-center gap-2 rounded-lg border bg-white px-3.5 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 dark:bg-gray-900 ${
                  returnError ? "border-rose-400" : "border-gray-200 dark:border-gray-800"
                }`}
              >
                <input
                  id="sinv-return"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  max={100}
                  value={returnPct}
                  onChange={(e) => {
                    setReturnPct(e.target.value);
                    setReturnError(null);
                  }}
                  aria-invalid={!!returnError}
                  aria-describedby={returnError ? "sinv-return-error" : undefined}
                  className="w-full bg-transparent text-sm font-semibold text-gray-900 outline-none dark:text-white"
                />
                <Percent className="h-4 w-4 shrink-0 text-gray-400" />
              </div>
              {returnError && (
                <p id="sinv-return-error" className="mt-1 text-xs text-rose-500">
                  {returnError}
                </p>
              )}
            </div>

            <div>
              <span className={labelClass}>Start month</span>
              <MonthSelector value={startMonth} onChange={setStartMonth} className="w-full" />
            </div>

            <div>
              <label htmlFor="sinv-horizon" className={labelClass}>
                Time horizon
              </label>
              <Select
                id="sinv-horizon"
                value={String(horizonMonths)}
                onChange={(v) => setHorizonMonths(Number(v))}
                options={HORIZON_OPTIONS}
                searchable={false}
              />
            </div>

            <div>
              <label htmlFor="sinv-custodian" className={labelClass}>
                Platform / Custodian
              </label>
              <input
                id="sinv-custodian"
                value={custodian}
                onChange={(e) => setCustodian(e.target.value)}
                placeholder="e.g. Bibit, Permata RDN, Stockbit"
                className={inputClass}
              />
            </div>

            <Button type="submit" disabled={!isDirty} loading={savingPlan} className="w-full">
              Save plan
            </Button>
          </form>

          <section
            aria-label="Strategy"
            className="rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
          >
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Strategy</h2>
            <dl className="mt-3 divide-y divide-gray-100 rounded-lg border border-gray-100 text-sm dark:divide-gray-800 dark:border-gray-800">
              {[
                ["Start", startLabel],
                ["Time horizon", `${data.horizonMonths} months`],
                ["Formula", "Monthly compounding"],
                ["Platform", displayedCustodian],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-gray-500 dark:text-gray-400">{k}</dt>
                  <dd className="min-w-0 truncate font-medium text-gray-900 dark:text-white">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              Transfers to your investment accounts and Investment income recorded in Spending /
              Income automatically update your progress here. Projections are estimates, not
              guaranteed returns.
            </p>
          </section>
        </div>
      </div>

      {/* Mobile Primary Action */}
      <MobileActionBar>
        <button
          type="button"
          onClick={openContribDrawer}
          className={buttonClass("primary", "lg", "w-full")}
        >
          <Plus className="h-4 w-4" />
          Log contribution
        </button>
      </MobileActionBar>
      </div>
      {drawerEl}
    </div>
  );
};
