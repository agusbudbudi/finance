import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { Popover, triggerClass } from "./Popover";

interface DatePickerProps {
  value: string; // yyyy-MM-dd or ""
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  clearable?: boolean;
  id?: string;
  "aria-label"?: string;
  size?: "md" | "sm";
  disabled?: boolean;
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const iso = (d: Date) => format(d, "yyyy-MM-dd");

export const DatePicker = ({
  value,
  onChange,
  min,
  max,
  placeholder = "Select date",
  clearable = false,
  id,
  "aria-label": ariaLabel,
  size = "md",
  disabled,
}: DatePickerProps) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const initial = value ? parseISO(value) : min ? parseISO(min) : new Date();
  const [view, setView] = useState(startOfMonth(initial));

  useEffect(() => {
    if (open) setView(startOfMonth(value ? parseISO(value) : min && iso(new Date()) < min ? parseISO(min) : new Date()));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(view), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(view), { weekStartsOn: 1 });
    const out: Date[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
    return out;
  }, [view]);

  const today = iso(new Date());
  const outOfRange = (d: string) => (min && d < min) || (max && d > max);
  const prevDisabled = !!min && iso(endOfMonth(addMonths(view, -1))) < min;
  const nextDisabled = !!max && iso(startOfMonth(addMonths(view, 1))) > max;

  const pick = (d: string) => {
    onChange(d);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <div className="relative w-full">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          className={`${triggerClass(disabled, size)} ${clearable && value ? "pr-9" : ""}`}
        >
          <Calendar className="h-4 w-4 shrink-0 text-gray-400" />
          <span className={`flex-1 truncate ${value ? "" : "text-gray-400"}`}>
            {value ? format(parseISO(value), "d MMM yyyy") : placeholder}
          </span>
        </button>
        {clearable && value && !disabled && (
          <button
            type="button"
            aria-label="Clear date"
            onClick={() => onChange("")}
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <Popover anchorRef={triggerRef} open={open} onClose={() => setOpen(false)} matchWidth={false} estimatedHeight={330}>
        <div role="dialog" aria-label="Choose date" className="w-[280px] p-3">
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              disabled={prevDisabled}
              onClick={() => setView((v) => addMonths(v, -1))}
              className="flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-gray-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-gray-900 dark:text-white">{format(view, "MMMM yyyy")}</span>
            <button
              type="button"
              aria-label="Next month"
              disabled={nextDisabled}
              onClick={() => setView((v) => addMonths(v, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-gray-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center">
            {WEEKDAYS.map((w) => (
              <span key={w} className="py-1 text-[11px] font-medium text-gray-400">
                {w}
              </span>
            ))}
            {days.map((d) => {
              const key = iso(d);
              const isSel = key === value;
              const isToday = key === today;
              const muted = !isSameMonth(d, view);
              const off = !!outOfRange(key);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={off}
                  aria-pressed={isSel}
                  aria-label={format(d, "EEEE, d MMMM yyyy")}
                  onClick={() => pick(key)}
                  className={`h-9 rounded-md text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-25 ${
                    isSel
                      ? "bg-primary-500 font-semibold text-white"
                      : `${muted ? "text-gray-300 dark:text-gray-600" : "text-gray-700 dark:text-gray-200"} hover:bg-gray-100 dark:hover:bg-gray-800 ${
                          isToday ? "font-semibold text-primary-600 ring-1 ring-inset ring-primary-200 dark:text-primary-400 dark:ring-primary-800" : ""
                        }`
                  }`}
                >
                  {format(d, "d")}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-gray-100 pt-2 dark:border-gray-800">
            <button
              type="button"
              disabled={!!outOfRange(today)}
              onClick={() => pick(today)}
              className="rounded-md px-2 py-1 text-sm font-semibold text-primary-600 hover:bg-primary-50 disabled:opacity-30 dark:text-primary-400 dark:hover:bg-primary-900/30"
            >
              Today
            </button>
            {clearable && value && (
              <button
                type="button"
                onClick={() => pick("")}
                className="rounded-md px-2 py-1 text-sm font-medium text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </Popover>
    </>
  );
};
