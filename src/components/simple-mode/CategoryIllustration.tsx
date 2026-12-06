import { ReactNode } from "react";

/**
 * Custom duotone illustrations, one per category in public/simple-mode-config.json.
 * Each category has a hue: `main` (shapes), `light` (secondary shapes) and `dark` (details).
 * The tile behind the drawing is the main hue at low opacity, so it works in light and dark mode.
 */
interface Hue {
  main: string;
  light: string;
  dark: string;
}

const HUES = {
  orange: { main: "#F97316", light: "#FDBA74", dark: "#C2410C" },
  blue: { main: "#3B82F6", light: "#93C5FD", dark: "#1D4ED8" },
  pink: { main: "#EC4899", light: "#F9A8D4", dark: "#BE185D" },
  amber: { main: "#F59E0B", light: "#FDE68A", dark: "#B45309" },
  purple: { main: "#8B5CF6", light: "#C4B5FD", dark: "#6D28D9" },
  red: { main: "#EF4444", light: "#FCA5A5", dark: "#B91C1C" },
  teal: { main: "#14B8A6", light: "#99F6E4", dark: "#0F766E" },
  green: { main: "#22C55E", light: "#86EFAC", dark: "#15803D" },
  sky: { main: "#0EA5E9", light: "#7DD3FC", dark: "#0369A1" },
  indigo: { main: "#6366F1", light: "#A5B4FC", dark: "#4338CA" },
  cyan: { main: "#06B6D4", light: "#A5F3FC", dark: "#0E7490" },
  slate: { main: "#64748B", light: "#CBD5E1", dark: "#334155" },
  emerald: { main: "#10B981", light: "#A7F3D0", dark: "#047857" },
  gray: { main: "#9CA3AF", light: "#E5E7EB", dark: "#4B5563" },
  rose: { main: "#F43F5E", light: "#FDA4AF", dark: "#BE123C" },
  fuchsia: { main: "#D946EF", light: "#F5D0FE", dark: "#A21CAF" },
  ochre: { main: "#CA8A04", light: "#FDE68A", dark: "#854D0E" },
} satisfies Record<string, Hue>;

type Drawing = (h: Hue) => ReactNode;

const D: Record<string, Drawing> = {
  house: (h) => (
    <>
      <path d="M2.8 11.2 12 3.5l9.2 7.7" stroke={h.dark} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M5 10.5 12 4.8l7 5.7V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill={h.main} />
      <rect x="10" y="14" width="4" height="7" rx="1" fill={h.dark} />
      <rect x="6.8" y="11.5" width="2.6" height="2.6" rx=".6" fill={h.light} />
      <rect x="14.6" y="11.5" width="2.6" height="2.6" rx=".6" fill={h.light} />
    </>
  ),
  shield: (h) => (
    <>
      <path d="M12 2.8 19.5 5.6v5.6c0 4.8-3.2 8.6-7.5 10-4.3-1.4-7.5-5.2-7.5-10V5.6z" fill={h.main} />
      <path d="M12 2.8v18.4c4.3-1.4 7.5-5.2 7.5-10V5.6z" fill={h.dark} fillOpacity=".25" />
      <path d="m8.6 12 2.4 2.4 4.6-4.8" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  phone: (h) => (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2.6" fill={h.main} />
      <rect x="7.8" y="5" width="8.4" height="12.6" rx="1.2" fill={h.light} />
      <path d="M10.8 9v5l4-2.5z" fill={h.dark} />
      <rect x="10.5" y="18.8" width="3" height="1.2" rx=".6" fill="#fff" fillOpacity=".8" />
    </>
  ),
  bowl: (h) => (
    <>
      <path d="M14.5 2.5 19 9" stroke={h.dark} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12.5 3 16 9" stroke={h.dark} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M6 11a6 4.2 0 0 1 12 0z" fill={h.light} />
      <path d="M3 11h18a9 8.5 0 0 1-18 0z" fill={h.main} />
      <rect x="9" y="19" width="6" height="2.2" rx="1" fill={h.dark} />
      <path d="M6 13.5a6 6 0 0 0 2.5 3.5" stroke="#fff" strokeOpacity=".6" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </>
  ),
  car: (h) => (
    <>
      <path d="M6.2 9 8 5.2A1.5 1.5 0 0 1 9.4 4.3h5.2a1.5 1.5 0 0 1 1.4.9L17.8 9z" fill={h.light} />
      <rect x="3" y="9" width="18" height="8.5" rx="3" fill={h.main} />
      <rect x="5" y="16" width="3.2" height="3.6" rx="1.2" fill={h.dark} />
      <rect x="15.8" y="16" width="3.2" height="3.6" rx="1.2" fill={h.dark} />
      <circle cx="7.3" cy="13" r="1.6" fill="#fff" />
      <circle cx="16.7" cy="13" r="1.6" fill="#fff" />
      <rect x="10" y="12.3" width="4" height="1.4" rx=".7" fill={h.light} />
    </>
  ),
  bag: (h) => (
    <>
      <path d="M9 8.5V6.5a3 3 0 0 1 6 0v2" stroke={h.dark} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M5 8h14l-1 12a2 2 0 0 1-2 1.8H8A2 2 0 0 1 6 20z" fill={h.main} />
      <path d="M12 17.8s-3-1.8-3-3.6a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.8-3 3.6-3 3.6z" fill={h.light} />
    </>
  ),
  bulb: (h) => (
    <>
      <circle cx="12" cy="10" r="7" fill={h.light} />
      <circle cx="12" cy="10" r="5" fill={h.main} />
      <path d="M10.3 10.5 12 12.2l1.7-1.7" stroke={h.dark} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="9" y="16" width="6" height="2.4" rx="1" fill="#94A3B8" />
      <rect x="9.8" y="18.8" width="4.4" height="2.2" rx="1" fill="#64748B" />
      <circle cx="10" cy="7.8" r="1.1" fill="#fff" fillOpacity=".8" />
    </>
  ),
  clapper: (h) => (
    <>
      <g transform="rotate(-10 12 6)">
        <rect x="3" y="4" width="18" height="4" rx="1" fill={h.dark} />
        <path d="M6 4h3l-2 4H4z M12 4h3l-2 4h-3z M18 4h3l-2 4h-3z" fill={h.light} />
      </g>
      <rect x="3" y="9.5" width="18" height="11.5" rx="2" fill={h.main} />
      <path d="M10.5 12.5v5.5l4.5-2.75z" fill="#fff" />
    </>
  ),
  heart: (h) => (
    <>
      <path d="M12 20.5s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 8a4.3 4.3 0 0 1 8 2.3c0 5.6-8 10.2-8 10.2z" fill={h.main} />
      <rect x="11" y="10" width="2" height="6.5" rx=".6" fill="#fff" />
      <rect x="8.75" y="12.25" width="6.5" height="2" rx=".6" fill="#fff" />
      <path d="M6.5 9.5a2.5 2.5 0 0 1 2-1.4" stroke={h.light} strokeWidth="1.3" strokeLinecap="round" fill="none" />
    </>
  ),
  people: (h) => (
    <>
      <circle cx="15.8" cy="7.6" r="3" fill={h.light} />
      <path d="M10.3 19.5a5.5 5.5 0 0 1 11 0z" fill={h.light} />
      <circle cx="8.8" cy="9" r="3.4" fill={h.main} />
      <path d="M2.8 21a6 6 0 0 1 12 0z" fill={h.main} />
    </>
  ),
  basket: (h) => (
    <>
      <circle cx="9" cy="8.5" r="3.2" fill={h.light} />
      <path d="M13.5 9.5c0-3.2 2.3-5.4 5.5-5.4 0 3.2-2.3 5.4-5.5 5.4z" fill={h.dark} />
      <path d="M3 11h18l-2 8.6a2 2 0 0 1-2 1.6H7a2 2 0 0 1-2-1.6z" fill={h.main} />
      <rect x="8" y="13.5" width="1.6" height="5.5" rx=".8" fill="#fff" fillOpacity=".75" />
      <rect x="11.2" y="13.5" width="1.6" height="5.5" rx=".8" fill="#fff" fillOpacity=".75" />
      <rect x="14.4" y="13.5" width="1.6" height="5.5" rx=".8" fill="#fff" fillOpacity=".75" />
    </>
  ),
  suitcase: (h) => (
    <>
      <path d="M9 8V5.8A1.3 1.3 0 0 1 10.3 4.5h3.4A1.3 1.3 0 0 1 15 5.8V8" stroke={h.dark} strokeWidth="1.8" fill="none" />
      <rect x="3" y="8" width="18" height="12.5" rx="2.2" fill={h.main} />
      <rect x="7" y="8" width="2" height="12.5" fill={h.light} />
      <rect x="15" y="8" width="2" height="12.5" fill={h.light} />
      <rect x="5" y="20" width="2.5" height="1.5" rx=".7" fill={h.dark} />
      <rect x="16.5" y="20" width="2.5" height="1.5" rx=".7" fill={h.dark} />
    </>
  ),
  card: (h) => (
    <>
      <rect x="2" y="5" width="20" height="14.5" rx="2.5" fill={h.main} />
      <rect x="2" y="8.5" width="20" height="3" fill={h.dark} />
      <rect x="5" y="14" width="4.5" height="3" rx=".7" fill={h.light} />
      <circle cx="16.3" cy="15.5" r="1.6" fill="#fff" fillOpacity=".6" />
      <circle cx="18.3" cy="15.5" r="1.6" fill="#fff" fillOpacity=".9" />
    </>
  ),
  spray: (h) => (
    <>
      <path d="M7.5 3.5h7l2.2 2.3h-3.2v1.4H9.5V5.5H7.5z" fill={h.dark} />
      <rect x="9.5" y="7" width="4" height="3" fill={h.light} />
      <path d="M8 10h7v10a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z" fill={h.main} />
      <rect x="9.3" y="13" width="4.4" height="4.2" rx="1" fill={h.light} />
      <circle cx="19" cy="5" r="1" fill={h.light} />
      <circle cx="20.3" cy="8" r=".9" fill={h.light} />
      <circle cx="18.6" cy="10.4" r=".8" fill={h.light} />
    </>
  ),
  receipt: (h) => (
    <>
      <path d="M5.5 2.5h13v19l-2.2-1.6-2.1 1.6-2.2-1.6-2.2 1.6-2.1-1.6-2.2 1.6z" fill={h.main} />
      <rect x="8.5" y="6.5" width="7" height="1.6" rx=".8" fill="#fff" />
      <rect x="8.5" y="10" width="7" height="1.6" rx=".8" fill="#fff" fillOpacity=".75" />
      <rect x="8.5" y="13.5" width="4.5" height="1.6" rx=".8" fill="#fff" fillOpacity=".75" />
    </>
  ),
  transfer: (h) => (
    <>
      <circle cx="12" cy="12" r="9.5" fill={h.main} />
      <path d="M7.5 9.5h9m-2.8-2.8 2.8 2.8-2.8 2.8" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 14.5h-9m2.8-2.8-2.8 2.8 2.8 2.8" stroke={h.light} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  tag: (h) => (
    <>
      <path d="M3 11.5V4.2A1.2 1.2 0 0 1 4.2 3h7.3l9.3 9.3a1.2 1.2 0 0 1 0 1.7l-6.8 6.8a1.2 1.2 0 0 1-1.7 0z" fill={h.main} />
      <circle cx="7.8" cy="7.8" r="1.8" fill="#fff" />
      <rect x="11" y="12.5" width="5" height="1.6" rx=".8" transform="rotate(45 13.5 13.3)" fill={h.light} />
    </>
  ),
  bills: (h) => (
    <>
      <rect x="4" y="5" width="18" height="11.5" rx="2" fill={h.light} />
      <rect x="2" y="8.5" width="18" height="11.5" rx="2" fill={h.main} />
      <circle cx="11" cy="14.25" r="3" fill={h.light} />
      <circle cx="5" cy="11.3" r=".9" fill="#fff" fillOpacity=".8" />
      <circle cx="17" cy="17.2" r=".9" fill="#fff" fillOpacity=".8" />
    </>
  ),
  chart: (h) => (
    <>
      <rect x="3.5" y="13" width="4.5" height="8" rx="1.2" fill={h.light} />
      <rect x="9.75" y="9" width="4.5" height="12" rx="1.2" fill={h.main} />
      <rect x="16" y="5" width="4.5" height="16" rx="1.2" fill={h.dark} />
      <path d="M3.5 9.5 9 5l3.5 2.5L18.5 2.5" stroke={h.main} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  refund: (h) => (
    <>
      <path d="M4 2.5h11v17l-1.9-1.4-1.8 1.4-1.8-1.4-1.8 1.4L6 18.1 4 19.5z" fill={h.light} />
      <rect x="6.5" y="6" width="6" height="1.4" rx=".7" fill="#fff" />
      <rect x="6.5" y="9" width="6" height="1.4" rx=".7" fill="#fff" />
      <circle cx="16.5" cy="16.5" r="5.5" fill={h.main} />
      <path d="M18.8 16.5a2.3 2.3 0 1 1-.8-1.8m.8-1.4v1.6h-1.6" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  gift: (h) => (
    <>
      <path d="M12 8C10 5 6.8 4.6 6.8 6.4S9.8 8 12 8zm0 0c2-3 5.2-3.4 5.2-1.6S14.2 8 12 8z" fill={h.light} />
      <rect x="3" y="8" width="18" height="4.2" rx="1" fill={h.dark} />
      <rect x="4.2" y="12" width="15.6" height="9.3" rx="1.5" fill={h.main} />
      <rect x="11" y="8" width="2" height="13.3" fill={h.light} />
    </>
  ),
  // Boarding house / apartment block with a key, rent paid to a landlord.
  building: (h) => (
    <>
      <rect x="3" y="2.8" width="14" height="2.6" rx="1" fill={h.dark} />
      <rect x="4" y="4.6" width="12" height="16.6" rx="1.4" fill={h.main} />
      <rect x="6.2" y="7.4" width="2.8" height="2.6" rx=".6" fill={h.light} />
      <rect x="11" y="7.4" width="2.8" height="2.6" rx=".6" fill={h.light} />
      <rect x="6.2" y="11.6" width="2.8" height="2.6" rx=".6" fill={h.light} />
      <rect x="11" y="11.6" width="2.8" height="2.6" rx=".6" fill={h.light} />
      <rect x="8.6" y="16" width="2.8" height="5.2" rx=".6" fill={h.dark} />
      <circle cx="19" cy="11.6" r="2.3" fill={h.light} stroke={h.dark} strokeWidth="1.4" />
      <rect x="18.3" y="13.6" width="1.4" height="7" rx=".5" fill={h.dark} />
      <rect x="19.4" y="17.4" width="1.8" height="1.2" rx=".4" fill={h.dark} />
      <rect x="19.4" y="19.4" width="1.3" height="1.2" rx=".4" fill={h.dark} />
    </>
  ),
  // Sparkles, personal treats and habits.
  sparkle: (h) => (
    <>
      <path d="M10 2.8c.7 4 2.6 5.9 6.6 6.6-4 .7-5.9 2.6-6.6 6.6-.7-4-2.6-5.9-6.6-6.6 4-.7 5.9-2.6 6.6-6.6z" fill={h.main} />
      <path d="M17.6 13c.4 2.1 1.3 3 3.4 3.4-2.1.4-3 1.3-3.4 3.4-.4-2.1-1.3-3-3.4-3.4 2.1-.4 3-1.3 3.4-3.4z" fill={h.dark} />
      <circle cx="18" cy="5" r="1.5" fill={h.light} />
      <circle cx="6" cy="19.2" r="1.3" fill={h.light} />
    </>
  ),
  // Heart held in an open hand, giving.
  handheart: (h) => (
    <>
      <path d="M12.6 12.4s-4.8-2.8-4.8-6a2.5 2.5 0 0 1 4.8-1.2 2.5 2.5 0 0 1 4.8 1.2c0 3.2-4.8 6-4.8 6z" fill={h.main} />
      <path d="M5 15h1.6l3.8-1.5a2.6 2.6 0 0 1 2.2.2l1.4.8h2.6a1.5 1.5 0 0 1 0 3H12.2h4.2l3-2a1.5 1.5 0 0 1 1.9 2.3l-3.5 3a3.2 3.2 0 0 1-2.1.8H5z" fill={h.light} />
      <rect x="2.4" y="14.2" width="3" height="7.6" rx=".9" fill={h.dark} />
    </>
  ),
  // Padlock, fixed-term time deposits.
  lock: (h) => (
    <>
      <path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" stroke={h.dark} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <rect x="4" y="10" width="16" height="11" rx="2.5" fill={h.main} />
      <circle cx="12" cy="14.5" r="1.6" fill={h.light} />
      <rect x="11.2" y="15.5" width="1.6" height="2.6" rx=".8" fill={h.light} />
    </>
  ),
  // Wallet, e-wallets and general spending accounts.
  wallet: (h) => (
    <>
      <rect x="5" y="4" width="13" height="5.5" rx="1.6" fill={h.light} />
      <rect x="3" y="7.5" width="18" height="13" rx="2.8" fill={h.main} />
      <rect x="14.5" y="11.8" width="6" height="4.4" rx="2" fill={h.dark} />
      <circle cx="16.8" cy="14" r=".9" fill="#fff" />
    </>
  ),
};

const EXPENSE: Record<string, [keyof typeof D, keyof typeof HUES]> = {
  "Food & Beverage": ["bowl", "orange"],
  Transportation: ["car", "blue"],
  Shopping: ["bag", "pink"],
  Utilities: ["bulb", "amber"],
  Entertainment: ["clapper", "purple"],
  Health: ["heart", "red"],
  Family: ["people", "teal"],
  Groceries: ["basket", "green"],
  Travel: ["suitcase", "sky"],
  Payment: ["card", "indigo"],
  "Household Supplies": ["spray", "cyan"],
  "Admin Fee": ["receipt", "slate"],
  "Account Transfer": ["transfer", "emerald"],
  Housing: ["building", "ochre"],
  Lifestyle: ["sparkle", "fuchsia"],
  Donation: ["handheart", "rose"],
  Other: ["tag", "gray"],
  // Recurring bill categories (src/pages/RecurringPage.tsx)
  Subscription: ["phone", "indigo"],
  Rent: ["house", "purple"],
  Insurance: ["shield", "emerald"],
  Loan: ["bills", "red"],
  // Full-mode expense / allocation categories (src/types/expense.ts)
  "Food & Drink": ["bowl", "orange"],
  Investment: ["chart", "green"],
  investment: ["chart", "green"],
  family_support: ["people", "teal"],
  daily_spending: ["bag", "pink"],
  savings: ["bills", "emerald"],
  emergency_fund: ["heart", "red"],
  ovo_topup: ["card", "purple"],
  credit_card_buffer: ["card", "indigo"],
  deposito: ["bills", "green"],
  lifestyle_buffer: ["clapper", "purple"],
  other: ["tag", "gray"],
};

const INCOME: Record<string, [keyof typeof D, keyof typeof HUES]> = {
  Salary: ["bills", "emerald"],
  Investment: ["chart", "green"],
  Reimbursement: ["refund", "sky"],
  Loan: ["transfer", "teal"],
  "Account Transfer": ["transfer", "emerald"],
  Other: ["gift", "amber"],
};

const ACCOUNT_TYPE: Record<string, [keyof typeof D, keyof typeof HUES]> = {
  savings: ["bills", "emerald"],
  checking: ["transfer", "blue"],
  ewallet: ["wallet", "purple"],
  deposit: ["lock", "amber"],
  investment: ["chart", "green"],
};

const ACCOUNT_PURPOSE: Record<string, [keyof typeof D, keyof typeof HUES]> = {
  general: ["wallet", "sky"],
  emergency_fund: ["shield", "emerald"],
  investment: ["chart", "green"],
};

type IllustrationKind = "expense" | "income" | "account_type" | "account_purpose";

const MAPS: Record<IllustrationKind, Record<string, [keyof typeof D, keyof typeof HUES]>> = {
  expense: EXPENSE,
  income: INCOME,
  account_type: ACCOUNT_TYPE,
  account_purpose: ACCOUNT_PURPOSE,
};

const resolve = (category: string | undefined, type: IllustrationKind) => {
  const map = MAPS[type];
  const [drawing, hue] = (category && map[category]) || ["tag", "gray"];
  return { draw: D[drawing], hue: HUES[hue] };
};

/** Category colour (main hue), used for charts so they match the illustrations. */
export const getCategoryColor = (category: string | undefined, type: IllustrationKind = "expense") =>
  resolve(category, type).hue.main;

interface Props {
  category?: string;
  type?: IllustrationKind;
  size?: number; // tile size in px
  className?: string;
}

export const CategoryIllustration = ({ category, type = "expense", size = 36, className = "" }: Props) => {
  const { draw, hue } = resolve(category, type);
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size, borderRadius: Math.round(size / 4), backgroundColor: `${hue.main}1F` }}
      title={category}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width={Math.round(size * 0.66)} height={Math.round(size * 0.66)} fill="none">
        {draw(hue)}
      </svg>
    </span>
  );
};

/** Category names → Select options with their illustration, for category dropdowns. */
export const categoryOptions = (names: string[], type: "expense" | "income" = "expense", size = 22) =>
  names.map((name) => ({
    value: name,
    label: name,
    icon: <CategoryIllustration category={name} type={type} size={size} />,
  }));

/** Joins category and sub category in one picker value (config names never contain it). */
const PAIR_SEP = "\u241F";

/** Value for a category › sub category pair in subCategoryOptions. */
export const subCategoryValue = (category: string, subCategory: string) =>
  category && subCategory ? `${category}${PAIR_SEP}${subCategory}` : "";

/** Splits a subCategoryOptions value back into its category and sub category. */
export const parseSubCategoryValue = (value: string): { category: string; subCategory: string } | null => {
  const [category, subCategory] = value.split(PAIR_SEP);
  return category && subCategory ? { category, subCategory } : null;
};

/**
 * Every category › sub category pair as Select options, so a sub category can be searched directly
 * (label = sub category, description = category, both searchable).
 */
export const subCategoryOptions = (map: Record<string, string[]>, type: "expense" | "income" = "expense", size = 22) =>
  Object.entries(map).flatMap(([category, subs]) =>
    subs.map((sub) => ({
      value: subCategoryValue(category, sub),
      label: sub,
      description: category,
      icon: <CategoryIllustration category={category} type={type} size={size} />,
    })),
  );

export type InvestmentActivityKind = "topup" | "return" | "withdrawal" | "manual";

const coinStack = (h: Hue) => (
  <>
    <rect x="2.5" y="17.6" width="11" height="3.4" rx="1.7" fill={h.main} />
    <rect x="3.5" y="13.8" width="11" height="3.4" rx="1.7" fill={h.light} />
    <rect x="2.5" y="10" width="11" height="3.4" rx="1.7" fill={h.main} />
  </>
);

const INVESTMENT_ACTIVITY: Record<InvestmentActivityKind, { draw: Drawing; hue: Hue; label: string }> = {
  // Coin dropping onto the stack: money moved into the portfolio.
  topup: {
    label: "Top up",
    hue: HUES.indigo,
    draw: (h) => (
      <>
        {coinStack(h)}
        <circle cx="18.6" cy="5.4" r="3" fill={h.main} />
        <circle cx="18.6" cy="5.4" r="1.4" fill={h.light} />
        <path d="M18.6 10.4v4.8m-2-2 2 2 2-2" stroke={h.dark} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  // Rising bars with a trend arrow: gain / return credited.
  return: {
    label: "Return",
    hue: HUES.emerald,
    draw: (h) => (
      <>
        <rect x="3.5" y="14.5" width="4" height="6.5" rx="1.2" fill={h.light} />
        <rect x="10" y="11" width="4" height="10" rx="1.2" fill={h.light} />
        <rect x="16.5" y="7.5" width="4" height="13.5" rx="1.2" fill={h.main} />
        <path d="M3.5 11 8.5 6.5l3.5 3L18.5 3.5" stroke={h.dark} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 3.3h3.7V7" stroke={h.dark} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  // Coin lifting off the stack: money taken out.
  withdrawal: {
    label: "Withdraw",
    hue: HUES.amber,
    draw: (h) => (
      <>
        {coinStack(h)}
        <path d="M18.6 15.2v-5m-2 2 2-2 2 2" stroke={h.dark} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="18.6" cy="5.4" r="3" fill={h.main} />
        <circle cx="18.6" cy="5.4" r="1.4" fill={h.light} />
      </>
    ),
  },
  // Ledger page with a pencil: entry logged by hand.
  manual: {
    label: "Manual entry",
    hue: HUES.slate,
    draw: (h) => (
      <>
        <rect x="3.5" y="3" width="13" height="18" rx="2.4" fill={h.light} />
        <path d="M6.5 7.5h7M6.5 11h7M6.5 14.5h4" stroke={h.main} strokeWidth="1.6" strokeLinecap="round" />
        <path d="m14.2 19.6.6-3.2 6-6a1.6 1.6 0 0 1 2.3 2.3l-6 6z" fill={h.main} />
        <path d="m14.2 19.6.6-3.2 2.6 2.6z" fill={h.dark} />
      </>
    ),
  },
};

/** Illustration tile for an investment activity row (same tile style as CategoryIllustration). */
export const InvestmentActivityIllustration = ({
  kind,
  size = 30,
  className = "",
}: {
  kind: InvestmentActivityKind;
  size?: number;
  className?: string;
}) => {
  const { draw, hue, label } = INVESTMENT_ACTIVITY[kind];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size, borderRadius: Math.round(size / 4), backgroundColor: `${hue.main}1F` }}
      title={label}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width={Math.round(size * 0.66)} height={Math.round(size * 0.66)} fill="none">
        {draw(hue)}
      </svg>
    </span>
  );
};
