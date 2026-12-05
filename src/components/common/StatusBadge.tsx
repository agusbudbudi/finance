import { ReactNode } from "react";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE: Record<BadgeTone, string> = {
  neutral: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
  success: "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300",
  warning: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  danger: "bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-300",
  info: "bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300",
};

/**
 * Small state label (Paid, Pending, Due in 3d, Over budget…). Status colours are reserved for
 * state — never use them for categories. Add an icon when colour alone carries meaning.
 */
export const StatusBadge = ({
  tone = "neutral",
  size = "md",
  icon,
  children,
  className = "",
}: {
  tone?: BadgeTone;
  /** md = text-xs (cards, drawers) · sm = 11px (dense list rows). */
  size?: "md" | "sm";
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <span
    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded font-semibold ${
      size === "sm" ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-0.5 text-xs"
    } ${TONE[tone]} ${className}`}
  >
    {icon}
    {children}
  </span>
);
