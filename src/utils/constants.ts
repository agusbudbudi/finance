import type { AccountType } from "../types/account";

export const BANKS = [
  "BCA",
  "Mandiri",
  "BRI",
  "BNI",
  "SeaBank",
  "Blu",
  "Permata",
  "OVO",
  "GoPay",
  "Dana",
] as const;

/** Labels for categories on older card charges (before card usage went through Spending). */
const CATEGORY_LABELS: Record<string, string> = {
  family_support: "Family Support",
  daily_spending: "Daily Spending",
  savings: "Savings",
  investment: "Investment",
  emergency_fund: "Emergency Fund",
  ovo_topup: "OVO Top-up",
  credit_card_buffer: "Credit Card Buffer",
  deposito: "Deposito",
  lifestyle_buffer: "Lifestyle / Buffer",
  other: "Other",
  food: "Food & Dining",
  transport: "Transportation",
  utilities: "Utilities",
  entertainment: "Entertainment",
  shopping: "Shopping",
  health: "Health",
  education: "Education",
};

export const categoryLabel = (c: string) => CATEGORY_LABELS[c] || c;

export const MONTHS = [
  "2026-01",
  "2026-02",
  "2026-03",
  "2026-04",
  "2026-05",
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
  "2026-11",
  "2026-12",
];

export const ACCOUNT_TYPE_OPTIONS: { value: AccountType; label: string }[] = [
  { value: "savings", label: "Savings account" },
  { value: "checking", label: "Checking account" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "deposit", label: "Time deposit" },
  { value: "investment", label: "Investment account" },
];
