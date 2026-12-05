import { ReactNode } from "react";

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Colour of the active label: positive (green) / negative (red) for in/out toggles. */
  tone?: "default" | "positive" | "negative";
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  "aria-label": string;
  /**
   * "toggle" (default): a form choice — role=group + aria-pressed, segments share the full width.
   * "tabs": switches a view — role=tablist + aria-selected, full width on mobile, fit from `sm`.
   */
  mode?: "toggle" | "tabs";
  /** md = h-9 text-sm (pages, forms) · sm = h-8 text-xs (compact cards). */
  size?: "md" | "sm";
  className?: string;
}

const ACTIVE_TONE = {
  default: "text-gray-900 dark:text-white",
  positive: "text-emerald-600 dark:text-emerald-400",
  negative: "text-rose-600 dark:text-rose-400",
};

/** The one segmented control / tab strip used across the app. */
export const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
  "aria-label": ariaLabel,
  mode = "toggle",
  size = "md",
  className = "",
}: SegmentedControlProps<T>) => {
  const tabs = mode === "tabs";
  return (
    <div
      role={tabs ? "tablist" : "group"}
      aria-label={ariaLabel}
      className={`scrollbar-hide flex gap-1 overflow-x-auto rounded-lg bg-gray-100 p-1 dark:bg-gray-800 ${
        tabs ? "w-full sm:w-fit" : "w-full"
      } ${className}`}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            {...(tabs ? { role: "tab", "aria-selected": active } : { "aria-pressed": active })}
            onClick={() => onChange(o.value)}
            className={`shrink-0 whitespace-nowrap rounded-md font-semibold transition-colors ${
              size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-4 text-sm"
            } ${tabs ? "flex-1 sm:flex-none" : "flex-1"} ${
              active
                ? `bg-white shadow-sm dark:bg-gray-700 ${ACTIVE_TONE[o.tone ?? "default"]}`
                : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
};
