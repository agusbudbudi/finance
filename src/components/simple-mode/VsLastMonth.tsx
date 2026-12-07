import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { StatusBadge, type BadgeTone } from "../common/StatusBadge";
import { monthDelta } from "../../utils/monthCompare";

const rp = (n: number) => `Rp ${Math.round(Math.abs(n)).toLocaleString("id-ID")}`;

/**
 * "+12% vs November (Rp +900.000)". `goodWhen` says which direction is good news:
 * spending going down is good, income going up is good.
 */
export const VsLastMonth = ({
  current,
  previous,
  prevMonthName,
  goodWhen,
}: {
  current: number;
  previous: number;
  prevMonthName: string;
  goodWhen: "down" | "up";
}) => {
  if (previous <= 0 && current <= 0) {
    return <span className="text-sm text-gray-500 dark:text-gray-400">No activity in {prevMonthName} either</span>;
  }
  if (previous <= 0) {
    return <span className="text-sm text-gray-500 dark:text-gray-400">Nothing recorded in {prevMonthName} to compare</span>;
  }
  const { diff, pct } = monthDelta(current, previous);
  const up = diff > 0;
  const flat = diff === 0;
  const good = flat ? null : up === (goodWhen === "up");
  const tone: BadgeTone = flat ? "neutral" : good ? "success" : "danger";
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-gray-500 dark:text-gray-400">
      <StatusBadge tone={tone} icon={<Icon className="h-3.5 w-3.5" />}>
        {flat ? "Same" : `${up ? "+" : "-"}${pct}%`} vs {prevMonthName}
      </StatusBadge>
      <span>
        {flat ? (
          `Rp ${Math.round(previous).toLocaleString("id-ID")} in ${prevMonthName}`
        ) : (
          <>
            <strong className="font-semibold text-gray-900 dark:text-white">
              {up ? "+" : "-"}
              {rp(diff)}
            </strong>{" "}
            from {rp(previous)}
          </>
        )}
      </span>
    </div>
  );
};

/** Small "▲ Rp 800rb" style change for one category row. */
export const CategoryChange = ({ current, previous, goodWhen }: { current: number; previous: number; goodWhen: "down" | "up" }) => {
  const diff = current - previous;
  if (diff === 0 || (previous === 0 && current === 0)) return null;
  const up = diff > 0;
  const good = up === (goodWhen === "up");
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  const abs = Math.abs(diff);
  const short =
    abs >= 1_000_000 ? `${(abs / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt` : abs >= 1_000 ? `${Math.round(abs / 1_000)}rb` : String(abs);
  return (
    <span
      className={`inline-flex items-center text-xs font-medium tabular-nums ${good ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
      title={previous === 0 ? "New this month" : `${up ? "Up" : "Down"} Rp ${abs.toLocaleString("id-ID")} from last month`}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {short}
    </span>
  );
};
