import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { ChevronDown, Percent, TrendingUp } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useInvestmentStore } from "../stores/useInvestmentStore";
import { formatCurrency } from "../utils/formatters";
import { toast } from "../components/common/Toast";
import { InvestmentProjection } from "../types/investment";
import { EmptyState } from "../components/common/EmptyState";
import { MoneyInput, labelClass } from "../components/common/form";
import { Button } from "../components/common/Button";
import { useSubmitting } from "../hooks/useSubmitting";

const BRAND = "#3069fe";
const monthShort = (m: string) => format(parseISO(`${m}-01`), "MMM yy");
const compact = (v: number) =>
  v === 0 ? "0" : v >= 1_000_000_000 ? `${(v / 1_000_000_000).toFixed(1)}B` : v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : `${Math.round(v / 1000)}K`;

/** Crosshair tooltip: both series + the gain at that month. */
const ProjectionTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: InvestmentProjection }[] }) => {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const gain = p.estimatedValue - p.cumulativeContribution;
  return (
    <div className="min-w-48 rounded-lg border border-gray-100 bg-white p-3 text-xs shadow-[0_8px_24px_-6px_rgba(9,21,51,0.18)] dark:border-gray-800 dark:bg-gray-900">
      <p className="mb-2 font-semibold text-gray-900 dark:text-white">{format(parseISO(`${p.month}-01`), "MMMM yyyy")}</p>
      <div className="space-y-1.5">
        <p className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
            <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: BRAND }} />
            Projected value
          </span>
          <span className="font-semibold text-gray-900 tabular-nums dark:text-white">{formatCurrency(p.estimatedValue)}</span>
        </p>
        <p className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
            <span className="h-0 w-3 border-t-2 border-dashed border-gray-400" />
            Contributed
          </span>
          <span className="font-semibold text-gray-900 tabular-nums dark:text-white">{formatCurrency(p.cumulativeContribution)}</span>
        </p>
        <p className="flex items-center justify-between gap-4 border-t border-gray-100 pt-1.5 dark:border-gray-800">
          <span className="text-gray-500 dark:text-gray-400">Gain</span>
          <span className="font-semibold text-gray-900 tabular-nums dark:text-white">+{formatCurrency(gain)}</span>
        </p>
      </div>
    </div>
  );
};

export const InvestmentPage = () => {
  const { investment, updateConfig, updateProjections } = useInvestmentStore();

  const [contribution, setContribution] = useState(0);
  const [returnPct, setReturnPct] = useState("0");
  const [returnError, setReturnError] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);
  const { busy: savingPlan, submit } = useSubmitting();

  useEffect(() => {
    updateProjections();
  }, [updateProjections]);

  // Keep the inputs in sync with the store (it can hydrate after this page mounts, e.g. after unlock).
  const savedContribution = investment?.monthlyContribution ?? 0;
  const savedReturn = investment?.estimatedAnnualReturn ?? 0;
  useEffect(() => {
    setContribution(savedContribution);
    setReturnPct(String(+(savedReturn * 100).toFixed(2)));
  }, [savedContribution, savedReturn]);

  const projections = investment?.projections ?? [];
  const last = projections[projections.length - 1];

  const summary = useMemo(() => {
    const contributed = last?.cumulativeContribution ?? 0;
    const value = last?.estimatedValue ?? 0;
    const gain = value - contributed;
    return { contributed, value, gain, gainPct: contributed > 0 ? (gain / contributed) * 100 : 0 };
  }, [last]);

  if (!investment) {
    return <div className="py-20 text-center text-sm text-gray-500 dark:text-gray-400">Loading investment data…</div>;
  }

  const startLabel = format(parseISO(`${investment.startMonth}-01`), "MMMM yyyy");
  const horizon = projections.length || 12;
  const parsedReturn = parseFloat(returnPct);
  const isDirty = contribution !== savedContribution || Math.abs(parsedReturn / 100 - savedReturn) > 1e-9;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isNaN(parsedReturn) || parsedReturn < 0 || parsedReturn > 100) {
      setReturnError("Enter a return between 0 and 100%");
      return;
    }
    setReturnError(null);
    await updateConfig(contribution, parsedReturn / 100);
    toast.success("Investment plan updated", `${formatCurrency(contribution)} / month · ${parsedReturn}% a year`);
  };


  return (
    <div className="space-y-5 pb-8 @container">
      {/* Header */}
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Investments</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Monthly mutual fund contributions starting {startLabel}, projected over {horizon} months.
        </p>
      </header>

      {/* Summary */}
      <section
        aria-label="Investment summary"
        className="grid grid-cols-1 gap-6 rounded-lg border border-gray-100 bg-white p-5 @3xl:grid-cols-2 @3xl:gap-8 @3xl:p-6 dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="flex flex-col justify-between gap-4">
          <div>
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Projected value in {horizon} months</span>
            <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900 tabular-nums md:text-4xl dark:text-white">
              {formatCurrency(summary.value)}
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              <span>from {formatCurrency(summary.contributed)} contributed</span>
              {summary.gain > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300">
                  <TrendingUp className="h-3 w-3" />+{summary.gainPct.toFixed(1)}%
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3 border-t border-gray-100 pt-5 @3xl:border-l @3xl:border-t-0 @3xl:pl-8 @3xl:pt-0 dark:border-gray-800">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Monthly</span>
            <span className="text-base font-bold text-gray-900 tabular-nums md:text-lg dark:text-white">
              {formatCurrency(investment.monthlyContribution)}
            </span>
            <span className="text-[11px] text-gray-400">contribution</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Est. return</span>
            <span className="text-base font-bold text-gray-900 tabular-nums md:text-lg dark:text-white">
              {+(investment.estimatedAnnualReturn * 100).toFixed(2)}%
            </span>
            <span className="text-[11px] text-gray-400">per year</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Interest</span>
            <span className="text-base font-bold text-emerald-600 tabular-nums md:text-lg dark:text-emerald-400">
              {formatCurrency(summary.gain)}
            </span>
            <span className="text-[11px] text-gray-400">estimated</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        {/* Projection chart */}
        <section
          aria-label={`${horizon}-month projection`}
          className="rounded-lg border border-gray-100 bg-white p-5 lg:col-span-2 dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{horizon}-month projection</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Monthly compounding from {startLabel}.</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400" aria-hidden="true">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: BRAND }} />
                Projected value
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 border-t-2 border-dashed border-gray-400" />
                Contributed
              </span>
            </div>
          </div>

          {investment.monthlyContribution > 0 ? (
            <div className="mt-4 h-64 w-full text-gray-400">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={projections} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="inv-area" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={BRAND} stopOpacity={0.16} />
                      <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} className="stroke-gray-100 dark:stroke-gray-800" />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "currentColor" }}
                    tickFormatter={monthShort}
                    interval="preserveStartEnd"
                    minTickGap={16}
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
                    name="Contributed"
                    stroke="#9ca3af"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    fill="none"
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2, className: "stroke-white dark:stroke-gray-900" }}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="estimatedValue"
                    name="Projected value"
                    stroke={BRAND}
                    strokeWidth={2}
                    fill="url(#inv-area)"
                    dot={false}
                    activeDot={{ r: 5, strokeWidth: 2, className: "stroke-white dark:stroke-gray-900" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-4 flex h-64 items-center justify-center rounded-md bg-gray-50/60 dark:bg-gray-800/30">
              <EmptyState
                illustration="chart"
                title="No contribution set"
                description="Set a monthly contribution in the plan to see the projection."
              />
            </div>
          )}

          {/* Table view (accessibility / exact numbers) */}
          {projections.length > 0 && investment.monthlyContribution > 0 && (
            <div className="mt-4 border-t border-gray-100 pt-3 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setShowTable((v) => !v)}
                aria-expanded={showTable}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
              >
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showTable ? "rotate-180" : ""}`} />
                {showTable ? "Hide" : "Show"} monthly breakdown
              </button>
              {showTable && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-gray-100 text-gray-500 dark:border-gray-800 dark:text-gray-400">
                        <th className="py-2 pr-3 font-medium">Month</th>
                        <th className="py-2 pr-3 text-right font-medium">Contributed</th>
                        <th className="py-2 pr-3 text-right font-medium">Projected value</th>
                        <th className="py-2 text-right font-medium">Gain</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 tabular-nums dark:divide-gray-800">
                      {projections.map((p) => (
                        <tr key={p.month} className="text-gray-900 dark:text-white">
                          <td className="py-2 pr-3">{format(parseISO(`${p.month}-01`), "MMM yyyy")}</td>
                          <td className="py-2 pr-3 text-right">{formatCurrency(p.cumulativeContribution)}</td>
                          <td className="py-2 pr-3 text-right font-semibold">{formatCurrency(p.estimatedValue)}</td>
                          <td className="py-2 text-right text-gray-500 dark:text-gray-400">
                            +{formatCurrency(p.estimatedValue - p.cumulativeContribution)}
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

        {/* Plan settings + strategy */}
        <div className="space-y-5">
          <form
            onSubmit={submit(handleSave)}
            aria-label="Investment plan"
            className="space-y-4 rounded-lg border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
          >
            <div>
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Plan</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Changes recalculate the projection.</p>
            </div>
            <div>
              <label htmlFor="inv-contribution" className={labelClass}>Monthly contribution</label>
              <MoneyInput id="inv-contribution" value={contribution} onChange={setContribution} />
            </div>
            <div>
              <label htmlFor="inv-return" className={labelClass}>Expected annual return</label>
              <div
                className={`flex h-11 items-center gap-2 rounded-lg border bg-white px-3.5 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 dark:bg-gray-900 ${
                  returnError ? "border-rose-400" : "border-gray-200 dark:border-gray-800"
                }`}
              >
                <input
                  id="inv-return"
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
                  aria-describedby={returnError ? "inv-return-error" : undefined}
                  className="w-full bg-transparent text-sm font-semibold text-gray-900 outline-none dark:text-white"
                />
                <Percent className="h-4 w-4 shrink-0 text-gray-400" />
              </div>
              {returnError && (
                <p id="inv-return-error" className="mt-1 text-xs text-rose-500">{returnError}</p>
              )}
            </div>
            <Button
              type="submit"
              disabled={!isDirty}
              loading={savingPlan}
              className="w-full"
            >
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
                ["Time horizon", `${horizon} months`],
                ["Formula", "Monthly compounding"],
                ["Custodian", "Permata RDN"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-gray-500 dark:text-gray-400">{k}</dt>
                  <dd className="font-medium text-gray-900 dark:text-white">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              Contributions are transferred monthly from your main liquidity to the RDN for diversified asset buying.
              Figures are estimates, not guaranteed returns.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
