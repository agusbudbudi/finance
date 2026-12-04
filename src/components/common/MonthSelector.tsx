import React from "react";
import { Calendar } from "lucide-react";
import { Select } from "./Select";

interface MonthSelectorProps {
  value: string; // YYYY-MM
  onChange: (value: string) => void;
  className?: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const YEARS = Array.from({ length: 11 }, (_, i) => 2025 + i); // 2025 to 2035

export const MonthSelector: React.FC<MonthSelectorProps> = ({
  value,
  onChange,
  className = "",
}) => {
  const [yearStr, monthStr] = value.split("-");
  const year = parseInt(yearStr);
  const month = parseInt(monthStr);

  const handleYearChange = (newYear: number) => {
    onChange(`${newYear}-${monthStr}`);
  };

  const handleMonthChange = (newMonth: number) => {
    onChange(`${yearStr}-${newMonth.toString().padStart(2, "0")}`);
  };

  return (
    <div
      className={`flex h-11 items-center gap-0.5 rounded-lg border border-gray-200 bg-white py-1 pl-3 pr-1 dark:border-gray-800 dark:bg-gray-900 ${className}`}
    >
      <Calendar className="mr-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
      <Select
        bare
        aria-label="Month"
        value={String(month)}
        onChange={(v) => handleMonthChange(parseInt(v))}
        options={MONTH_NAMES.map((name, i) => ({ value: String(i + 1), label: name }))}
        searchable={false}
      />
      <div className="h-5 w-px bg-gray-200 dark:bg-gray-800" />
      <Select
        bare
        aria-label="Year"
        value={String(year)}
        onChange={(v) => handleYearChange(parseInt(v))}
        options={YEARS.map((y) => String(y))}
        searchable={false}
      />
    </div>
  );
};
