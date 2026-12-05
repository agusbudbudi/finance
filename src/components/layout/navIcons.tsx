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
type Shapes = (p: SVGProps<SVGElement>, s: SVGProps<SVGElement>, f: SVGProps<SVGElement>, d: SVGProps<SVGElement>) => ReactNode;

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
        {shapes(p as SVGProps<SVGElement>, s as SVGProps<SVGElement>, f as SVGProps<SVGElement>, d as SVGProps<SVGElement>)}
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

export const WalletIcon = make((p, s, _f, d) => (
  <>
    <R {...s} x="5" y="3" width="13" height="6" rx="2" />
    <R {...p} x="3" y="7" width="18" height="13.5" rx="3" />
    <R {...d} x="14" y="11.6" width="5.6" height="4.4" rx="2.2" />
  </>
));

export const CardIcon = make((p, s, _f, d) => (
  <>
    <R {...s} x="5.5" y="3" width="16" height="11" rx="2.5" />
    <R {...p} x="2.5" y="8" width="16" height="12.5" rx="2.5" />
    <P {...d} d="M2.5 12.2h16M6 16.6h3" />
  </>
));

export const BriefcaseIcon = make((p, s, f, d) => (
  <>
    <P {...f} d="M8.5 7V5.6a2.1 2.1 0 0 1 2.1-2.1h2.8a2.1 2.1 0 0 1 2.1 2.1V7" />
    <P {...s} d="M3 12.5h18V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" />
    <P {...p} d="M6 7h12a3 3 0 0 1 3 3v2.5H3V10a3 3 0 0 1 3-3z" />
    <P {...d} d="M12 11.2v2.6" />
  </>
));

export const ChecklistIcon = make((p, s, _f, d) => (
  <>
    <R {...p} x="4" y="4.5" width="16" height="16.5" rx="3" />
    <R {...s} x="8.5" y="2.5" width="7" height="4" rx="1.6" />
    <P {...d} d="m7.8 11.2 1.5 1.5 2.8-2.9M14.3 11.5h2.2M7.8 16.4l1.5 1.5 2.8-2.9M14.3 16.7h2.2" />
  </>
));

export const ReceiptIcon = make((p, _s, _f, d) => (
  <>
    <P {...p} d="M5.5 3.5h13a1 1 0 0 1 1 1V21l-2.6-1.6L14.3 21l-2.3-1.6L9.7 21l-2.6-1.6L4.5 21V4.5a1 1 0 0 1 1-1z" />
    <P {...d} d="M8.5 8.3h7M8.5 12h7M8.5 15.7h4" />
  </>
));

export const CalendarBoltIcon = make((p, s, f, d) => (
  <>
    <R {...s} x="3" y="5" width="18" height="5" rx="2.5" />
    <R {...p} x="3" y="8.5" width="18" height="12.5" rx="3" />
    <P {...f} d="M8 3v4M16 3v4" />
    <P {...d} d="m12.8 11.3-2.6 3.9h3.3l-.9 3.4 2.8-4.2h-3.3z" />
  </>
));

export const GrowthIcon = make((_p, s, f) => (
  <>
    <P {...s} d="M3 20.5v-5.2l5-4.3 4 3 6-6.2 3 2.6v10.1z" />
    <P {...f} d="m3 15.3 5-4.3 4 3 6-6.2" />
    <P {...f} d="M14.6 7.8H18v3.4" />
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
