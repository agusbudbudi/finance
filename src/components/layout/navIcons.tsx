import { ReactNode, SVGProps } from "react";

/**
 * Custom duotone nav icons (24×24), drawn in the same language as the Fidom logo and the
 * category illustrations.
 *
 * Every icon is described with four kinds of shapes:
 *  - p (primary)   – the main body
 *  - s (secondary) – supporting body
 *  - f (frame)     – open strokes (handles, arrows) that stay strokes in both states
 *  - d (detail)    – marks drawn on top of the primary body (lines, checks)
 *
 * Inactive: everything is a thin outline in currentColor.
 * Active:   primary is filled, secondary is a light tint of currentColor, details are knocked out
 *           (white in light mode, near-black in dark mode where the active colour is light).
 */
type Shapes = (
  p: SVGProps<SVGElement>,
  s: SVGProps<SVGElement>,
  f: SVGProps<SVGElement>,
  d: SVGProps<SVGElement>,
  active: boolean,
) => ReactNode;

export interface NavIconProps {
  active?: boolean;
  className?: string;
}

const make = (shapes: Shapes) => {
  const Icon = ({ active = false, className = "" }: NavIconProps) => {
    const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.6 } as const;
    const p = active ? { fill: "currentColor" } : stroke;
    const s = active ? { fill: "currentColor", fillOpacity: 0.28 } : stroke;
    const f = active ? { ...stroke, strokeWidth: 1.9 } : stroke;
    const d = active
      ? { fill: "none", strokeWidth: 1.7, className: "stroke-white dark:stroke-gray-900" }
      : stroke;
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`shrink-0 ${className}`}
      >
        {shapes(
          p as SVGProps<SVGElement>,
          s as SVGProps<SVGElement>,
          f as SVGProps<SVGElement>,
          d as SVGProps<SVGElement>,
          active,
        )}
      </svg>
    );
  };
  return Icon;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const R = (props: any) => <rect {...props} />;
const P = (props: any) => <path {...props} />;
const C = (props: any) => <circle {...props} />;

export const OverviewIcon = make((p, s) => (
  <>
    <R {...p} x="3" y="3" width="8" height="10" rx="2.2" />
    <R {...s} x="13" y="3" width="8" height="6" rx="2.2" />
    <R {...s} x="3" y="15" width="8" height="6" rx="2.2" />
    <R {...p} x="13" y="11" width="8" height="10" rx="2.2" />
  </>
));

export const WalletIcon = make((p, s, _f, d, active) => (
  <>
    {active ? (
      <P {...s} d="M5.5 7V5a2 2 0 0 1 2-2h8.5a2 2 0 0 1 2 2v2z" />
    ) : (
      <P {...s} d="M5.5 7V5a2 2 0 0 1 2-2h8.5a2 2 0 0 1 2 2v2" />
    )}
    <R {...p} x="3" y="7" width="18" height="13.5" rx="3" />
    {active ? (
      <R {...d} x="14.2" y="11.6" width="5.6" height="4.4" rx="2.2" />
    ) : (
      <P {...d} d="M21 11.6h-4.4a2.2 2.2 0 0 0 0 4.4H21" />
    )}
  </>
));

export const CardIcon = make((p, s, _f, d, active) => (
  <>
    {active ? (
      <R {...s} x="5.5" y="3" width="16" height="11" rx="2.5" />
    ) : (
      <P {...s} d="M6 8V5.5A2.5 2.5 0 0 1 8.5 3H19a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 19 14h-.5" />
    )}
    <R {...p} x="2.5" y="8" width="16" height="12.5" rx="2.5" />
    <P {...d} d="M2.5 12.2h16M6 16.6h3" />
  </>
));

export const BriefcaseIcon = make((p, s, f, d, active) => (
  <>
    <P {...f} d="M8.5 7V5.6a2.1 2.1 0 0 1 2.1-2.1h2.8a2.1 2.1 0 0 1 2.1 2.1V7" />
    {active ? (
      <P {...s} d="M3 12.5h18V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" />
    ) : (
      <P {...s} d="M21 12.5V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4.5" />
    )}
    <P {...p} d="M6 7h12a3 3 0 0 1 3 3v2.5H3V10a3 3 0 0 1 3-3z" />
    <P {...d} d="M12 11.2v2.6" />
  </>
));

export const ChecklistIcon = make((p, s, _f, d, active) => (
  <>
    <R {...p} x="4" y="4.5" width="16" height="16.5" rx="3" />
    {active ? (
      <R {...s} x="8.5" y="2.5" width="7" height="4" rx="1.6" />
    ) : (
      <P {...s} d="M9 4.5V3.6A1.1 1.1 0 0 1 10.1 2.5h3.8A1.1 1.1 0 0 1 15 3.6v.9" />
    )}
    <P {...d} d="m7.8 11.2 1.5 1.5 2.8-2.9M14.3 11.5h2.2M7.8 16.4l1.5 1.5 2.8-2.9M14.3 16.7h2.2" />
  </>
));

export const ReceiptIcon = make((p, _s, _f, d) => (
  <>
    <P {...p} d="M5.5 3.5h13a1 1 0 0 1 1 1V21l-2.6-1.6L14.3 21l-2.3-1.6L9.7 21l-2.6-1.6L4.5 21V4.5a1 1 0 0 1 1-1z" />
    <P {...d} d="M8.5 8.3h7M8.5 12h7M8.5 15.7h4" />
  </>
));

export const CalendarBoltIcon = make((p, _s, f, d, active) => (
  <>
    <R {...p} x="3" y="5" width="18" height="16" rx="3" />
    <P {...f} d={active ? "M8 2.5v3M16 2.5v3" : "M8 2.5V5M16 2.5V5"} />
    <P {...d} d="M3 9.5h18" />
    <P {...d} d="m12.8 11.8-2.3 3.4h3l-.8 3.2 2.5-3.6h-3z" />
  </>
));

export const GrowthIcon = make((_p, _s, f, _d, active) => (
  <>
    {active && (
      <P
        fill="currentColor"
        fillOpacity={0.2}
        stroke="none"
        d="M4 19.5v-4.3l4.8-4.2 3.8 2.9 6.4-6.4v12z"
      />
    )}
    <P {...f} d="M3.5 19.5h17" />
    <P {...f} d="m4 15.2 4.8-4.2 3.8 2.9 6.4-6.4" />
    <P {...f} d="M15 7.5h4v4" />
  </>
));

export const IncomeIcon = make((p, _s, f) => (
  <>
    <P {...p} d="M3 14h3.8l1.6 3h7.2l1.6-3H21v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" />
    <P {...f} d="M12 3v8.5M8.3 7.8 12 11.5l3.7-3.7" />
  </>
));

export const PieIcon = make((p, s) => (
  <>
    <P {...p} d="M11 3.6a8.6 8.6 0 1 0 9.4 9.4H11z" />
    <P {...s} d="M13.6 2.6a8 8 0 0 1 7.8 7.8h-7.8z" />
  </>
));

export const TargetIcon = make((p, s, _f, d) => (
  <>
    <C {...s} cx="12" cy="12" r="9" />
    <C {...p} cx="12" cy="12" r="5.6" />
    <C {...d} cx="12" cy="12" r="1.9" />
  </>
));

/**
 * Statement upload: a bank statement page with a folded corner and an upward arrow.
 * Drawn for solid (primary) buttons, the page is filled with currentColor and the
 * arrow is knocked out with `knockoutClassName` (defaults to the primary button colour).
 */
/** Duotone (light page, brand-blue details). Colours are fixed, so it only suits light and dark surfaces alike. */
export const StatementUploadIcon = ({ className = "" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`shrink-0 ${className}`}
  >
    {/* page */}
    <path
      className="fill-primary-200 dark:fill-primary-800"
      d="M7 2.5h7.2l5.3 5.3V19a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 19V5A2.5 2.5 0 0 1 7 2.5z"
    />
    {/* folded corner */}
    <path
      className="fill-primary-400 stroke-primary-500 dark:fill-primary-600 dark:stroke-primary-400"
      strokeWidth={1.2}
      d="M14.2 2.5v3.3a2 2 0 0 0 2 2h3.3z"
    />
    {/* upload arrow */}
    <path
      fill="none"
      className="stroke-primary-600 dark:stroke-primary-300"
      strokeWidth={1.9}
      d="M12 18v-6.5M9.25 14.25 12 11.5l2.75 2.75"
    />
    {/* statement lines */}
    <path fill="none" className="stroke-primary-500 dark:stroke-primary-400" strokeWidth={1.5} strokeOpacity={0.6} d="M7.75 7h3.5" />
  </svg>
);
