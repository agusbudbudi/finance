import { useState, type ComponentType, type ReactNode } from "react";
import { Battery, CheckCircle2, ChevronDown, Signal, Wifi } from "lucide-react";
import { BankLogo } from "../common/BankLogo";
import { StatusBadge } from "../common/StatusBadge";
import { formatCurrency } from "../../utils/formatters";
import { CategoryIllustration } from "../simple-mode/CategoryIllustration";
import {
  CalendarBoltIcon,
  PieIcon,
  ReceiptIcon,
  StatementUploadIcon,
  TargetIcon,
  WalletIcon,
  type NavIconProps,
} from "../layout/navIcons";
import { BudgetPreview, ImportPreview, SummaryPreview, panelCard } from "./LandingPreviews";

/**
 * "Every feature" section: half an iPhone on the left, an accordion of features on the right.
 * Opening a feature swaps the screen in the phone. Screens use the same markup as the real app,
 * filled with dummy data (no personal data). From lg the phone sits beside the list; below lg it
 * moves inside the open item, so the screen is always next to the text that explains it.
 */

const SpendingMock = () => (
  <section aria-hidden="true" className={`${panelCard} overflow-hidden`}>
    <ul className="divide-y divide-gray-50 dark:divide-gray-800/60">
      {[
        { name: "Kopi pagi", category: "Food & Beverage", sub: "Coffee", from: "Jago", amount: 28000 },
        { name: "Ojek online", category: "Transportation", sub: "Ride-hailing", from: "BCA", amount: 16500 },
        { name: "Belanja mingguan", category: "Groceries", sub: "Supermarket", from: "blu", amount: 342000 },
      ].map((t) => (
        <li key={t.name} className="flex items-center gap-3 px-3 py-2.5">
          <CategoryIllustration category={t.category} size={38} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">{t.name}</span>
            <span className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-gray-500 dark:text-gray-400">
              <span>{t.sub}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <BankLogo name={t.from} size={14} />
                {t.from}
              </span>
            </span>
          </div>
          <span className="text-right text-sm font-semibold tabular-nums text-gray-900 dark:text-white">
            {formatCurrency(t.amount)}
          </span>
        </li>
      ))}
      <li className="flex items-center gap-3 px-3 py-2.5">
        <CategoryIllustration category="Salary" type="income" size={38} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">Monthly salary</span>
          <span className="text-[12px] text-gray-500 dark:text-gray-400">Salary · to BCA</span>
        </div>
        <span className="text-right text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
          + {formatCurrency(12000000)}
        </span>
      </li>
      <li className="flex items-center gap-3 px-3 py-2.5">
        <CategoryIllustration category="Account Transfer" size={38} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">BCA to Jago</span>
          <span className="text-[12px] text-gray-500 dark:text-gray-400">Own transfer</span>
        </div>
        <StatusBadge size="sm">Not counted</StatusBadge>
      </li>
    </ul>
  </section>
);

const BillsMock = () => (
  <div className="space-y-3">
    <section className={`${panelCard} p-3.5`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Paid this month</span>
        <span className="text-sm font-bold tabular-nums text-gray-900 dark:text-white">3 of 5</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
        <div className="h-full rounded-full bg-emerald-500" style={{ width: "60%" }} />
      </div>
      <p className="mt-2 text-[12px] tabular-nums text-gray-400">
        {formatCurrency(3150000)} of {formatCurrency(5240000)}
      </p>
    </section>
    <section className={`${panelCard} overflow-hidden`}>
      <ul className="divide-y divide-gray-50 dark:divide-gray-800/60">
        {[
          { name: "Kost bulanan", category: "Rent", due: "Due 1 Dec", amount: 1800000, tone: "success" as const, tag: "Paid" },
          { name: "Internet rumah", category: "Utilities", due: "Due 5 Dec", amount: 385000, tone: "success" as const, tag: "Paid" },
          { name: "Netflix", category: "Subscription", due: "Due 14 Dec", amount: 186000, tone: "warning" as const, tag: "Due in 3d" },
          { name: "Asuransi", category: "Insurance", due: "Due 20 Dec", amount: 650000, tone: "neutral" as const, tag: "Upcoming" },
        ].map((b) => (
          <li key={b.name} className="flex items-center gap-3 px-3 py-2.5">
            <CategoryIllustration category={b.category} size={36} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">{b.name}</span>
              <span className="text-[12px] text-gray-500 dark:text-gray-400">{b.due}</span>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="text-sm font-semibold tabular-nums text-gray-900 dark:text-white">
                {formatCurrency(b.amount)}
              </span>
              <StatusBadge size="sm" tone={b.tone}>{b.tag}</StatusBadge>
            </div>
          </li>
        ))}
      </ul>
    </section>
  </div>
);

const AccountsMock = () => (
  <div className="space-y-3">
    <section className={`${panelCard} p-3.5`}>
      <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Liquid assets</span>
      <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-gray-900 dark:text-white">
        {formatCurrency(48250000)}
      </p>
      <p className="mt-1 text-[12px] text-emerald-600 dark:text-emerald-400">All 4 accounts match their statements</p>
    </section>
    <section className={`${panelCard} overflow-hidden`}>
      <ul className="divide-y divide-gray-50 dark:divide-gray-800/60">
        {[
          { bank: "BCA", balance: 31400000 },
          { bank: "Jago", balance: 9850000 },
          { bank: "blu", balance: 4200000 },
          { bank: "SeaBank", balance: 2800000 },
        ].map((a) => (
          <li key={a.bank} className="flex items-center gap-3 px-3 py-2.5">
            <BankLogo name={a.bank} size={28} />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold text-gray-900 dark:text-white">{a.bank}</span>
              <span className="text-[12px] tabular-nums text-gray-500 dark:text-gray-400">{formatCurrency(a.balance)}</span>
            </div>
            <StatusBadge size="sm" tone="success">
              <CheckCircle2 className="h-3 w-3" />
              Reconciled
            </StatusBadge>
          </li>
        ))}
      </ul>
    </section>
  </div>
);

interface Feature {
  id: string;
  icon: ComponentType<NavIconProps>;
  title: string;
  /** Title shown in the phone's app bar. */
  screen: string;
  pitch: string;
  points: string[];
  Mock: ComponentType;
}

const FEATURE_LIST: Feature[] = [
  {
    id: "import",
    icon: StatementUploadIcon,
    title: "Statement import",
    screen: "Import",
    pitch: "Drop your e-statement and every row is read for you. No typing, no CSV wrangling.",
    points: ["BCA, Jago, blu and SeaBank, credit cards included", "Duplicates are caught, so nothing is posted twice", "Read on your device, never uploaded"],
    Mock: ImportPreview,
  },
  {
    id: "summary",
    icon: PieIcon,
    title: "Summary",
    screen: "Summary",
    pitch: "Open Fidom and know in one glance how much you can still spend today.",
    points: ["Safe to spend per day, based on your budget", "Compared with last month, category by category", "Updates the moment you import"],
    Mock: SummaryPreview,
  },
  {
    id: "spending",
    icon: ReceiptIcon,
    title: "Spending and income",
    screen: "Spending",
    pitch: "Every transaction sorted into a category, with the account it came from.",
    points: ["Categorized on import, fix it once and it sticks", "Own-account transfers stay out of your totals", "Reimbursements are paired with what they repay"],
    Mock: SpendingMock,
  },
  {
    id: "budget",
    icon: TargetIcon,
    title: "Budget",
    screen: "Budget",
    pitch: "Set a limit per category. Actual spending fills itself in from your statements.",
    points: ["See which limit is close before it is crossed", "Sub category breakdown inside each budget", "Pacing against how far the month has gone"],
    Mock: BudgetPreview,
  },
  {
    id: "bills",
    icon: CalendarBoltIcon,
    title: "Bills",
    screen: "Bills",
    pitch: "Recurring bills are ticked off by themselves when the payment shows up in a statement.",
    points: ["Upcoming and overdue bills at the top", "Matched to real payments, never entered twice", "Know what is still to pay this month"],
    Mock: BillsMock,
  },
  {
    id: "accounts",
    icon: WalletIcon,
    title: "Accounts",
    screen: "Accounts",
    pitch: "All your accounts and pockets in one place, each checked against its statement.",
    points: ["Balances that match the bank, to the rupiah", "Liquid assets over time, per account", "Pockets and main accounts kept apart"],
    Mock: AccountsMock,
  },
];

/** Half an iPhone, cropped at the bottom by its stage. The screen content is passed in. */
const PhoneStage = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="relative mx-auto h-[500px] w-full max-w-[460px] overflow-hidden rounded-3xl bg-linear-to-b from-primary-100/80 to-transparent px-6 pt-10 sm:px-12 dark:from-primary-900/30">
    <div className="mx-auto w-full max-w-[320px] rounded-t-[46px] bg-gray-900 p-2.5 pb-0 shadow-[0_24px_60px_-12px_rgba(9,21,51,0.35)]">
      <div className="relative h-[460px] overflow-hidden rounded-t-[38px] bg-gray-50 dark:bg-gray-950">
        <div className="absolute left-1/2 top-2.5 h-6 w-24 -translate-x-1/2 rounded-full bg-gray-900" aria-hidden="true" />
        <div className="flex items-center justify-between px-6 pt-3.5 text-[12px] font-semibold text-gray-900 dark:text-white" aria-hidden="true">
          <span>9:41</span>
          <span className="flex items-center gap-1">
            <Signal className="h-3 w-3" />
            <Wifi className="h-3 w-3" />
            <Battery className="h-4 w-4" />
          </span>
        </div>
        <div className="px-4 pb-2 pt-5">
          <h3 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">{title}</h3>
        </div>
        <div key={title} className="lp-swap px-3 pb-6">
          {children}
        </div>
      </div>
    </div>
  </div>
);

export const FeatureShowcase = () => {
  // openId: which item is expanded (null = all closed). shownId: the screen in the phone, which
  // stays on the last opened feature when the item is closed again.
  const [openId, setOpenId] = useState<string | null>(FEATURE_LIST[0].id);
  const [shownId, setShownId] = useState(FEATURE_LIST[0].id);
  const toggle = (id: string) => {
    setOpenId((cur) => (cur === id ? null : id));
    setShownId(id);
  };

  return (
    <section aria-labelledby="showcase-title" className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
      <div className="mx-auto max-w-xl space-y-2 text-center">
        <h2 id="showcase-title" className="text-[28px] leading-tight font-bold tracking-tight sm:text-3xl">
          Every feature, in one place
        </h2>
        <p className="text-[15px] sm:text-sm text-gray-500 dark:text-gray-400">
          Pick a feature to see how it looks. Sample data shown.
        </p>
      </div>

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-2 lg:gap-10">
        <div className="hidden lg:block">
          {FEATURE_LIST.map(({ id, screen, Mock }) =>
            id === shownId ? (
              <PhoneStage key={id} title={screen}>
                <Mock />
              </PhoneStage>
            ) : null,
          )}
        </div>

        <ul className="flex flex-col gap-3">
          {FEATURE_LIST.map(({ id, icon: Icon, title, screen, pitch, points, Mock }) => {
            const open = id === openId;
            return (
              <li key={id} className="rounded-2xl bg-primary-50/70 dark:bg-primary-900/10">
                <h3>
                  <button
                    type="button"
                    id={`feature-${id}-button`}
                    aria-expanded={open}
                    aria-controls={`feature-${id}-panel`}
                    onClick={() => toggle(id)}
                    className="flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 sm:px-5"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-600 dark:bg-gray-900 dark:text-primary-300">
                      <Icon active={open} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 text-[17px] font-semibold text-gray-900 sm:text-base dark:text-white">
                      {title}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                </h3>
                <div
                  id={`feature-${id}-panel`}
                  role="region"
                  aria-labelledby={`feature-${id}-button`}
                  className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-3 px-4 pb-5 sm:px-5">
                      <p className="text-[15px] sm:text-sm leading-relaxed text-gray-600 dark:text-gray-300">{pitch}</p>
                      <ul className="space-y-1.5">
                        {points.map((p) => (
                          <li key={p} className="flex items-start gap-2 text-[15px] sm:text-sm text-gray-600 dark:text-gray-300">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" aria-hidden="true" />
                            {p}
                          </li>
                        ))}
                      </ul>
                      <div className="pt-2 lg:hidden">
                        {open && (
                          <PhoneStage title={screen}>
                            <Mock />
                          </PhoneStage>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
};
