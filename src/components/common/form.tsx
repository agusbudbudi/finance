import { ReactNode } from "react";

/* Shared form styles — import these instead of redefining them per file. */
export const labelClass = "mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400";
export const inputClass =
  "h-11 w-full rounded-lg border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-gray-800 dark:bg-gray-900 dark:text-white";
export const errorClass = "mt-1 text-xs text-rose-500";

/** Label + control + error/hint, with consistent spacing. */
export const Field = ({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: ReactNode;
  htmlFor?: string;
  error?: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) => (
  <div>
    {htmlFor ? (
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
    ) : (
      <span className={labelClass}>{label}</span>
    )}
    {children}
    {error ? <p className={errorClass}>{error}</p> : hint ? <p className="mt-1 text-xs text-gray-400">{hint}</p> : null}
  </div>
);

/**
 * Rupiah amount input with thousand separators. Stores a plain number.
 * size "lg" is the big amount at the top of add/edit forms; "md" matches other inputs.
 */
export const MoneyInput = ({
  id,
  value,
  onChange,
  size = "md",
  invalid = false,
  autoFocus = false,
  placeholder = "0",
}: {
  id: string;
  value: number;
  onChange: (value: number) => void;
  size?: "md" | "lg";
  invalid?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
}) => {
  const lg = size === "lg";
  return (
    <div
      className={`flex items-center gap-2 rounded-lg border bg-white focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 dark:bg-gray-900 ${
        lg ? "h-14 px-4" : "h-11 px-3.5"
      } ${invalid ? "border-rose-400" : "border-gray-200 dark:border-gray-800"}`}
    >
      <span className={`font-semibold text-gray-400 ${lg ? "text-lg" : "text-sm"}`}>Rp</span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        aria-invalid={invalid || undefined}
        value={value ? value.toLocaleString("id-ID") : ""}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)}
        placeholder={placeholder}
        className={`w-full bg-transparent text-gray-900 outline-none dark:text-white ${
          lg ? "text-2xl font-bold" : "text-sm font-semibold"
        }`}
      />
    </div>
  );
};

/** Search box with icon and a clear button — the same everywhere. */
export const SearchInput = ({
  value,
  onChange,
  placeholder = "Search",
  "aria-label": ariaLabel,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  "aria-label": string;
  className?: string;
}) => (
  <div className={`relative ${className}`}>
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 fill-none stroke-gray-400"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="h-10 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-9 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-gray-800 dark:bg-gray-900 dark:text-white [&::-webkit-search-cancel-button]:hidden"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange("")}
        aria-label="Clear search"
        className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    )}
  </div>
);
