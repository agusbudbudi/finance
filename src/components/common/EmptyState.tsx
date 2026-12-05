import { ReactNode } from "react";
import { buttonClass } from "./Button";

/**
 * Global empty state: a duotone illustration + title + optional description and actions.
 *
 * Illustrations share one composition (soft disc, object, two sparkles) and use Tailwind fill/stroke
 * classes, so they follow the brand palette and switch automatically in dark mode.
 */
export type EmptyIllustration =
  | "transactions"
  | "search"
  | "wallet"
  | "card"
  | "calendar"
  | "chart"
  | "income"
  | "target"
  | "done";

interface EmptyStateProps {
  illustration: EmptyIllustration;
  title: ReactNode;
  description?: ReactNode;
  /** Primary + optional secondary buttons, rendered in a row under the text. */
  action?: ReactNode;
  /** "md" for page sections, "sm" for compact cards (dashboard widgets). */
  size?: "md" | "sm";
  className?: string;
}

/* Shared palette (classes so dark mode just works) */
const disc = "fill-primary-50 dark:fill-primary-900/25";
const main = "fill-primary-500 dark:fill-primary-400";
const soft = "fill-primary-200 dark:fill-primary-800";
const paper = "fill-white stroke-primary-100 dark:fill-gray-800 dark:stroke-gray-700";
const line = "stroke-primary-200 dark:stroke-primary-700";
const ink = "stroke-primary-500 dark:stroke-primary-400";
const spark = "fill-primary-300 dark:fill-primary-600";

const Sparkles = () => (
  <>
    <path className={spark} d="M95 18l1.6 4.4L101 24l-4.4 1.6L95 30l-1.6-4.4L89 24l4.4-1.6z" />
    <circle className={spark} cx="22" cy="30" r="3" />
    <circle className={spark} cx="100" cy="92" r="2.2" />
  </>
);

const ART: Record<EmptyIllustration, ReactNode> = {
  transactions: (
    <>
      <rect className={soft} x="42" y="26" width="44" height="58" rx="6" transform="rotate(8 64 55)" />
      <path className={paper} strokeWidth="1.5" d="M36 24h40a4 4 0 0 1 4 4v66l-6-4-6 4-6-4-6 4-6-4-6 4-6-4-6 4V28a4 4 0 0 1 4-4z" />
      <path className={`${line} fill-none`} strokeWidth="3" strokeLinecap="round" d="M44 40h28M44 51h28M44 62h16" />
      <circle className={main} cx="70" cy="74" r="10" />
      <path className="fill-none stroke-white dark:stroke-gray-900" strokeWidth="2.6" strokeLinecap="round" d="M70 69v10M66 74h8" />
    </>
  ),
  search: (
    <>
      <rect className={paper} strokeWidth="1.5" x="30" y="22" width="46" height="60" rx="6" />
      <path className={`${line} fill-none`} strokeWidth="3" strokeLinecap="round" d="M39 38h28M39 49h22M39 60h14" />
      <circle className={`${soft} ${ink}`} cx="74" cy="66" r="15" strokeWidth="5" />
      <path className={`${ink} fill-none`} strokeWidth="6" strokeLinecap="round" d="M85 77l10 10" />
    </>
  ),
  wallet: (
    <>
      <rect className={soft} x="34" y="28" width="46" height="22" rx="5" transform="rotate(-8 57 39)" />
      <rect className={main} x="26" y="40" width="68" height="46" rx="9" />
      <rect className={paper} strokeWidth="1.5" x="66" y="54" width="28" height="18" rx="9" />
      <circle className={main} cx="76" cy="63" r="3.5" />
      <path className="fill-none stroke-white/40" strokeWidth="2" strokeLinecap="round" d="M34 50h22" />
    </>
  ),
  card: (
    <>
      <rect className={soft} x="38" y="26" width="58" height="38" rx="7" transform="rotate(8 67 45)" />
      <rect className={main} x="24" y="40" width="62" height="42" rx="7" />
      <rect className="fill-gray-900/25 dark:fill-black/30" x="24" y="49" width="62" height="7" />
      <rect className="fill-amber-300" x="32" y="62" width="12" height="9" rx="2" />
      <path className="fill-none stroke-white/70" strokeWidth="2.4" strokeLinecap="round" d="M56 74h20" />
    </>
  ),
  calendar: (
    <>
      <rect className={paper} strokeWidth="1.5" x="28" y="30" width="64" height="56" rx="8" />
      <path className={main} d="M36 30h48a8 8 0 0 1 8 8v8H28v-8a8 8 0 0 1 8-8z" />
      <path className={`${ink} fill-none`} strokeWidth="4" strokeLinecap="round" d="M44 24v12M76 24v12" />
      <g className={soft}>
        <rect x="38" y="54" width="10" height="9" rx="2" />
        <rect x="55" y="54" width="10" height="9" rx="2" />
        <rect x="72" y="54" width="10" height="9" rx="2" />
        <rect x="38" y="69" width="10" height="9" rx="2" />
      </g>
      <rect className={main} x="55" y="69" width="10" height="9" rx="2" />
    </>
  ),
  chart: (
    <>
      <rect className={paper} strokeWidth="1.5" x="24" y="26" width="72" height="60" rx="8" />
      <g className={soft}>
        <rect x="36" y="58" width="10" height="18" rx="2.5" />
        <rect x="52" y="48" width="10" height="28" rx="2.5" />
        <rect x="68" y="54" width="10" height="22" rx="2.5" />
      </g>
      <path className={`${ink} fill-none`} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" d="M34 52l14-10 12 6 18-14" />
      <circle className={main} cx="78" cy="34" r="4.5" />
    </>
  ),
  income: (
    <>
      <ellipse className={soft} cx="60" cy="80" rx="26" ry="7" />
      <rect className={soft} x="34" y="66" width="52" height="14" rx="7" />
      <ellipse className={main} cx="60" cy="66" rx="26" ry="7" />
      <path className={`${ink} fill-none`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" d="M60 22v28M49 40l11 11 11-11" />
    </>
  ),
  target: (
    <>
      <circle className={paper} strokeWidth="1.5" cx="58" cy="60" r="30" />
      <circle className={soft} cx="58" cy="60" r="21" />
      <circle className={paper} strokeWidth="1.5" cx="58" cy="60" r="12" />
      <circle className={main} cx="58" cy="60" r="5.5" />
      <path className={`${ink} fill-none`} strokeWidth="4" strokeLinecap="round" d="M60 58l24-24" />
      <path className={main} d="M80 26l10 2-2 10-6 2-6-6z" />
    </>
  ),
  done: (
    <>
      <circle className="fill-emerald-100 dark:fill-emerald-900/40" cx="60" cy="58" r="28" />
      <circle className="fill-emerald-500 dark:fill-emerald-400" cx="60" cy="58" r="19" />
      <path className="fill-none stroke-white dark:stroke-gray-900" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" d="M51 58l6.5 6.5L70 52" />
    </>
  ),
};

export const EmptyIllustrationArt = ({ name, size = 112 }: { name: EmptyIllustration; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 112" aria-hidden="true" className="shrink-0">
    <circle className={disc} cx="60" cy="58" r="50" />
    <Sparkles />
    {ART[name]}
  </svg>
);

export const EmptyState = ({ illustration, title, description, action, size = "md", className = "" }: EmptyStateProps) => {
  const sm = size === "sm";
  return (
    <div className={`flex flex-col items-center justify-center text-center ${sm ? "px-4 py-6" : "px-6 py-12"} ${className}`}>
      <EmptyIllustrationArt name={illustration} size={sm ? 72 : 112} />
      <h2 className={`font-semibold text-gray-900 dark:text-white ${sm ? "mt-2 text-sm" : "mt-3 text-base"}`}>{title}</h2>
      {description && (
        <p className={`mt-1 max-w-sm text-gray-500 dark:text-gray-400 ${sm ? "text-xs" : "text-sm"}`}>{description}</p>
      )}
      {action && <div className={`flex flex-wrap items-center justify-center gap-2 ${sm ? "mt-3" : "mt-5"}`}>{action}</div>}
    </div>
  );
};

/** Standard empty-state buttons, so actions look the same everywhere. */
export const emptyPrimaryBtn = buttonClass("primary", "md");
export const emptySecondaryBtn = buttonClass("secondary", "md");
