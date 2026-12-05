import { ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger-icon";
type Size = "lg" | "md" | "sm";

const VARIANT: Record<Variant, string> = {
  primary: "bg-primary-500 text-white hover:bg-primary-600 disabled:bg-primary-300",
  secondary:
    "border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800",
  ghost: "text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white",
  "danger-icon":
    "border border-gray-200 text-gray-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-gray-800 dark:hover:bg-rose-900/20",
};
const SIZE: Record<Size, string> = {
  lg: "h-11 px-4 text-sm", // page header actions, drawer/modal footers
  md: "h-10 px-4 text-sm", // empty-state and inline actions
  sm: "h-8 px-3 text-xs", // row actions
};

/** Class string for a button-styled element (also usable on links). */
export const buttonClass = (variant: Variant = "primary", size: Size = "lg", extra = "") =>
  `${extra.split(" ").includes("hidden") ? "" : "inline-flex "}items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed ${
    VARIANT[variant]
  } ${variant === "danger-icon" ? (size === "lg" ? "h-11 w-11" : size === "md" ? "h-10 w-10" : "h-8 w-8") : SIZE[size]} ${extra}`;

/** Spinner shown inside a button while its action runs. */
export const ButtonSpinner = () => <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />;

/**
 * `loading`: shows a spinner and disables the button (use while saving). The label stays,
 * so the button keeps its width and the user still sees what is happening.
 */
export const Button = ({
  variant = "primary",
  size = "lg",
  className = "",
  type = "button",
  loading = false,
  disabled,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }) => (
  <button
    type={type}
    className={buttonClass(variant, size, className)}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    {...rest}
  >
    {loading && <ButtonSpinner />}
    {children}
  </button>
);

/**
 * Page-header action: shown from `md` up (on mobile the same action lives in MobileActionBar).
 * Use for the primary "Add …" button and secondary header buttons like "Import".
 */
export const headerActionClass = (variant: Extract<Variant, "primary" | "secondary"> = "primary") =>
  buttonClass(variant, "lg", "hidden md:inline-flex");
