import { Check } from "lucide-react";

interface CheckboxProps {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
  id?: string;
  ariaLabel?: string;
}

/**
 * Custom checkbox (not the default browser look). Matches the accent-primary-500
 * styling already used by the import row checkboxes.
 */
export const Checkbox = ({
  checked = false,
  onChange,
  disabled = false,
  label,
  className = "",
  id,
  ariaLabel,
}: CheckboxProps) => (
  <label
    className={`relative inline-flex items-center gap-2 cursor-pointer select-none ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`}
  >
    <input
      type="checkbox"
      id={id}
      checked={checked}
      onChange={(e) => onChange?.(e.target.checked)}
      disabled={disabled}
      aria-label={ariaLabel}
      className="sr-only"
    />
    <div
      className={`shrink-0 h-5 w-5 rounded-sm border flex items-center justify-center transition-all ${
        checked
          ? "bg-primary-500 border-primary-500 text-white"
          : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
      }`}
    >
      {checked && <Check className="h-3 w-3" />}
    </div>
    {label && <span className="text-sm text-gray-600 dark:text-gray-300">{label}</span>}
  </label>
);
