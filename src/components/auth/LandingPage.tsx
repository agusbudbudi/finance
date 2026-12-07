import { ArrowRight, CheckCircle2, ChevronRight, FileText, Lock, Upload } from "lucide-react";
import { BankLogo } from "../common/BankLogo";
import { buttonClass } from "../common/Button";
import { StatusBadge } from "../common/StatusBadge";
import { formatCurrency } from "../../utils/formatters";
import { BillsArt, InvestmentsArt, LiquidAssetsArt, SpendingArt } from "../dashboard/HeroArt";

interface LandingPageProps {
  /** Signed in already: every CTA becomes "Open dashboard". */
  signedIn: boolean;
  onOpenDashboard: () => void;
  onSignIn: () => void;
  onGetStarted: () => void;
}

const STATEMENT_BANKS = ["BCA", "Jago", "blu", "SeaBank"];

const FEATURES = [
  {
    art: LiquidAssetsArt,
    title: "Accounts that reconcile",
    body: "Every balance is checked against your e-statement, so you know the numbers are right.",
  },
  {
    art: SpendingArt,
    title: "Spending, sorted for you",
    body: "Transactions are categorized on import. Transfers and reimbursements stay out of your totals.",
  },
  {
    art: BillsArt,
    title: "Bills ticked off",
    body: "Recurring bills are matched to the payments in your statements. Nothing is posted twice.",
  },
  {
    art: InvestmentsArt,
    title: "Investments on plan",
    body: "Track contributions and returns against a monthly plan and see where it leads.",
  },
];

/** Tiny static previews of each step, drawn with the real app components so they match the product. */
const previewRow =
  "flex min-w-0 items-center gap-2 overflow-hidden rounded-lg border border-gray-100 bg-white px-2.5 py-2 text-xs dark:border-gray-800 dark:bg-gray-900";

const UploadPreview = () => (
  <div className="space-y-2">
    <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-primary-300 bg-white/70 py-3 text-xs font-medium text-primary-600 dark:border-primary-700 dark:bg-gray-900/50 dark:text-primary-300">
      <Upload className="h-3.5 w-3.5" />
      Drop your PDF here
    </div>
    <div className={previewRow}>
      <BankLogo name="BCA" size={22} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">BCA_December.pdf</p>
        <p className="text-xs text-gray-400">Read on this device</p>
      </div>
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
    </div>
  </div>
);

const ReviewPreview = () => (
  <div className="space-y-2">
    {[
      { name: "Lunch", tag: "Food", amount: 48000 },
      { name: "Monthly salary", tag: "Income", amount: 12000000, income: true },
    ].map((r) => (
      <div key={r.name} className={previewRow}>
        <p className="min-w-0 flex-1 truncate font-semibold">{r.name}</p>
        <StatusBadge tone="neutral" size="sm">{r.tag}</StatusBadge>
        <span
          className={`shrink-0 font-semibold tabular-nums ${r.income ? "text-emerald-600 dark:text-emerald-400" : ""}`}
        >
          {r.income ? "+" : "−"}
          {formatCurrency(r.amount)}
        </span>
      </div>
    ))}
    <div className={`${previewRow} opacity-60`}>
      <p className="min-w-0 flex-1 truncate font-semibold line-through">Lunch</p>
      <StatusBadge tone="warning" size="sm">Duplicate, skipped</StatusBadge>
    </div>
  </div>
);

const MonthPreview = () => (
  <div className="space-y-2">
    <div className={`${previewRow} flex-col items-stretch gap-2`}>
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">December reconciliation</span>
        <span className="text-gray-500 dark:text-gray-400">
          <strong className="tabular-nums text-gray-900 dark:text-white">3</strong> of 3
        </span>
      </div>
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-1.5 flex-1 rounded-full bg-emerald-500" />
        ))}
      </div>
    </div>
    {["BCA", "Jago"].map((b) => (
      <div key={b} className={previewRow}>
        <BankLogo name={b} size={22} />
        <p className="min-w-0 flex-1 truncate font-semibold">{b}</p>
        <StatusBadge tone="success" size="sm">
          <CheckCircle2 className="h-3 w-3" />
          Reconciled
        </StatusBadge>
      </div>
    ))}
  </div>
);

/** "See Fidom in action": dummy-data mini versions of real screens. No personal data. */
const SummaryPreview = () => (
  <div className="space-y-2">
    <div className="grid grid-cols-2 gap-2">
      {[
        { label: "Income", value: 18500000, tone: "text-emerald-600 dark:text-emerald-400" },
        { label: "Spending", value: 11240000, tone: "" },
      ].map((k) => (
        <div key={k.label} className={`${previewRow} flex-col items-start gap-0.5`}>
          <span className="text-xs text-gray-400">{k.label}</span>
          <span className={`font-bold tabular-nums ${k.tone}`}>{formatCurrency(k.value)}</span>
        </div>
      ))}
    </div>
    <div className={`${previewRow} flex-col items-stretch gap-1.5`}>
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">Budget used</span>
        <span className="tabular-nums text-gray-500 dark:text-gray-400">68%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
        <span className="block h-full w-[68%] rounded-full bg-primary-500" />
      </div>
    </div>
    <div className={previewRow}>
      <p className="min-w-0 flex-1 truncate font-semibold">Left over</p>
      <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
        {formatCurrency(7260000)}
      </span>
    </div>
  </div>
);

const BudgetPreview = () => (
  <div className="space-y-2">
    {[
      { name: "Food & Beverage", pct: 44, bar: "bg-primary-500", tag: "On track", tone: "success" as const },
      { name: "Transportation", pct: 92, bar: "bg-amber-500", tag: "Getting close", tone: "warning" as const },
      { name: "Shopping", pct: 100, bar: "bg-rose-500", tag: "Over limit", tone: "danger" as const },
    ].map((b) => (
      <div key={b.name} className={`${previewRow} flex-col items-stretch gap-1.5`}>
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate font-semibold">{b.name}</span>
          <StatusBadge tone={b.tone} size="sm">{b.tag}</StatusBadge>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
          <span className={`block h-full rounded-full ${b.bar}`} style={{ width: `${b.pct}%` }} />
        </div>
      </div>
    ))}
  </div>
);

const ImportPreview = () => (
  <div className="space-y-2">
    <div className={previewRow}>
      <BankLogo name="Jago" size={22} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">Jago, December</p>
        <p className="text-xs text-gray-400">6 pockets</p>
      </div>
      <StatusBadge tone="success" size="sm">
        <CheckCircle2 className="h-3 w-3" />
        Balances match
      </StatusBadge>
    </div>
    {[
      { name: "Kopi pagi", tag: "Food", amount: 28000 },
      { name: "Ojek online", tag: "Transport", amount: 16500 },
    ].map((r) => (
      <div key={r.name} className={previewRow}>
        <p className="min-w-0 flex-1 truncate font-semibold">{r.name}</p>
        <StatusBadge tone="neutral" size="sm">{r.tag}</StatusBadge>
        <span className="shrink-0 font-semibold tabular-nums">−{formatCurrency(r.amount)}</span>
      </div>
    ))}
    <div className={`${previewRow} opacity-60`}>
      <p className="min-w-0 flex-1 truncate font-semibold">Ojek online</p>
      <StatusBadge tone="warning" size="sm">Already imported</StatusBadge>
    </div>
  </div>
);

const SHOWCASE = [
  {
    preview: SummaryPreview,
    title: "Your month at a glance",
    body: "Income, spending and what is left over, updated as soon as you import.",
  },
  {
    preview: BudgetPreview,
    title: "Budgets that track themselves",
    body: "Set a limit per category. Actuals fill in from your statements.",
  },
  {
    preview: ImportPreview,
    title: "Imports you can trust",
    body: "Balances are checked against the statement, and repeat rows are never double counted.",
  },
];

const STEPS = [
  {
    preview: UploadPreview,
    title: "Upload your e-statement",
    body: "Drop the PDF from your bank app. It is read on this device only.",
  },
  {
    preview: ReviewPreview,
    title: "Review in one list",
    body: "Check categories, skip duplicates, and confirm what gets saved.",
  },
  {
    preview: MonthPreview,
    title: "See your month",
    body: "Summary, budgets, bills and accounts update together.",
  },
];

const FAQS = [
  {
    q: "Which banks are supported?",
    a: "BCA (including credit card statements), Jago, blu and SeaBank. More banks are added over time.",
  },
  {
    q: "What file can I import?",
    a: "The PDF e-statement you download from your bank app. Other formats are not supported yet.",
  },
  {
    q: "Does Fidom connect to my bank?",
    a: "No. There is no bank login or account linking. You upload a statement yourself, once a month.",
  },
  {
    q: "Where does my data go?",
    a: "The PDF is read in your browser and is not uploaded. Only the rows you confirm are saved, encrypted with your master password, and synced across your devices.",
  },
  {
    q: "What if I import the same transactions twice?",
    a: "Duplicates are detected and skipped, and you review everything before it is saved.",
  },
  {
    q: "Can I export my data?",
    a: "Yes. You can export a full snapshot of your data whenever you like.",
  },
];

const PRIVACY_POINTS = [
  {
    icon: FileText,
    tone: "bg-primary-50 text-primary-500 dark:bg-primary-900/30 dark:text-primary-300",
    title: "Statements stay on your device",
    body: "PDFs are parsed in the browser. Only the rows you confirm are saved.",
  },
  {
    icon: Lock,
    tone: "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
    title: "Your key, your vault",
    body: "Data is encrypted with a master password only you know.",
  },
  {
    icon: CheckCircle2,
    tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400",
    title: "Always yours to take",
    body: "Export a full snapshot of your data whenever you like.",
  },
];

/* Same palette and language as the HeroArt feature illustrations. */
const ART = {
  main: "fill-primary-500 dark:fill-primary-400",
  soft: "fill-primary-200 dark:fill-primary-800",
  softStroke: "stroke-primary-200 dark:stroke-primary-800",
  paper: "fill-white stroke-primary-100 dark:fill-gray-800 dark:stroke-gray-700",
  knock: "fill-white dark:fill-gray-900",
  knockStroke: "stroke-white dark:stroke-gray-900",
};

/**
 * Privacy illustration in the HeroArt style: a statement being read (scan line) and locked by a
 * shield, syncing to the cloud only as masked data. Animations live in index.css (lp-*).
 */
const PrivacyIllustration = () => (
  <svg viewBox="6 2 118 96" aria-hidden="true" className="auth-illustration mx-auto w-full max-w-[200px]">
    {/* sheet behind */}
    <rect className={ART.soft} x="22" y="12" width="46" height="60" rx="6" transform="rotate(-8 45 42)" />

    {/* statement */}
    <path
      className={ART.paper}
      strokeWidth="1.2"
      d="M33 16h30l13 13v46a5 5 0 0 1-5 5H33a5 5 0 0 1-5-5V21a5 5 0 0 1 5-5z"
    />
    <path className={ART.soft} d="M63 16v9a4 4 0 0 0 4 4h9z" />
    <rect className={ART.main} x="35" y="25" width="18" height="5" rx="2.5" />
    <path
      className={`${ART.softStroke} fill-none`}
      strokeWidth="3"
      strokeLinecap="round"
      d="M36 40h28M36 48h28M36 56h18M36 64h22"
    />
    {/* scan line: read here, on the device */}
    <rect className="lp-scan fill-primary-400" x="31" y="35" width="42" height="2" rx="1" />

    {/* cloud with masked payload */}
    <path className={ART.soft} d="M91 36a7 7 0 0 1-.8-14 10.5 10.5 0 0 1 20-2.8A8.5 8.5 0 0 1 108.5 36z" />
    {[93, 99, 105].map((x, i) => (
      <rect
        key={x}
        className={`auth-blink ${ART.knock}`}
        x={x}
        y="27"
        width="4"
        height="2.6"
        rx="1.3"
        style={{ animationDelay: `${i * 0.2}s` }}
      />
    ))}
    {/* encrypted sync: shield to cloud */}
    <path
      className={`lp-flow ${ART.softStroke} fill-none`}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeDasharray="3 4"
      d="M86 50c3-5 6-8 10-12"
    />

    {/* shield + lock */}
    <g>
      <path className={ART.main} d="M82 48l18 6v13c0 12-8 21-18 25-10-4-18-13-18-25V54z" />
      <path className="fill-primary-700 dark:fill-primary-600" fillOpacity=".35" d="M82 48v44c10-4 18-13 18-25V54z" />
      <path
        className={`${ART.knockStroke} fill-none`}
        strokeWidth="2.6"
        strokeLinecap="round"
        d="M77 69v-4a5 5 0 0 1 10 0v4"
      />
      <rect className={ART.knock} x="74" y="68" width="16" height="12" rx="3" />
      <rect className={ART.main} x="81" y="71.5" width="2" height="5" rx="1" />
    </g>

    {/* amber check badge */}
    <g>
      <rect className="fill-amber-500 dark:fill-amber-400" x="14.5" y="61" width="17" height="17" rx="4.5" />
      <rect className="fill-amber-400 dark:fill-amber-300" x="14" y="60" width="17" height="17" rx="4.5" />
      <path
        className="fill-none stroke-amber-900/75 dark:stroke-amber-950/80"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m18.5 68.5 3 3 5-5.5"
      />
    </g>
  </svg>
);

/** On the blue hero: white primary button, outlined white secondary. */
const ON_BRAND_PRIMARY =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-primary-600 transition-colors hover:bg-primary-50";
const ON_BRAND_SECONDARY =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/40 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10";

const ON_BRAND_PRIMARY_SM =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-primary-600 transition-colors hover:bg-primary-50";

/** Primary + secondary call to action; one "Open dashboard" button once signed in. */
const Ctas = ({
  signedIn,
  onOpenDashboard,
  onSignIn,
  onGetStarted,
  onBrand = false,
}: LandingPageProps & { onBrand?: boolean }) => {
  const primary = onBrand ? ON_BRAND_PRIMARY : buttonClass("primary", "lg", "px-5");
  const secondary = onBrand ? ON_BRAND_SECONDARY : buttonClass("secondary", "lg", "px-5");
  return signedIn ? (
    <button type="button" onClick={onOpenDashboard} className={primary}>
      Open dashboard
      <ArrowRight className="h-4 w-4" />
    </button>
  ) : (
    <>
      <button type="button" onClick={onGetStarted} className={primary}>
        Get started
        <ArrowRight className="h-4 w-4" />
      </button>
      <button type="button" onClick={onSignIn} className={secondary}>
        Sign in
      </button>
    </>
  );
};

/** Public front door at "/". Leads to sign-in / sign-up, or straight to the dashboard when signed in. */
export const LandingPage = ({ signedIn, onOpenDashboard, onSignIn, onGetStarted }: LandingPageProps) => (
  <div className="scrollbar-hide fixed inset-0 z-[9999] overflow-y-auto overflow-x-hidden bg-white text-gray-900 dark:bg-gray-950 dark:text-white">
    {/* Nav: brand blue, continuous with the hero */}
    <header className="sticky top-0 z-10 border-b border-white/10 bg-primary-500 text-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white">
            <img src="/finance-logo.png" alt="" className="h-5 w-5 object-contain" />
          </span>
          <div className="flex flex-col leading-none">
            <span className="text-base font-bold tracking-tight">Fidom</span>
            <span className="mt-0.5 text-xs text-primary-100">Personal Finance</span>
          </div>
        </div>
        <nav className="flex items-center gap-2">
          {signedIn ? (
            <button type="button" onClick={onOpenDashboard} className={ON_BRAND_PRIMARY_SM}>
              Open dashboard
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex h-9 items-center rounded-lg px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Sign in
              </button>
              <button type="button" onClick={onGetStarted} className={`${ON_BRAND_PRIMARY_SM} hidden sm:inline-flex`}>
                Get started
              </button>
            </>
          )}
        </nav>
      </div>
    </header>

    <main>
      {/* Hero: full-bleed brand blue */}
      <section>
        {/* Blue block with a curved bottom edge. Bottom padding reserves room for the top half of the laptop (height is about 0.6 of its width), which is pulled up over it below. */}
        <div
          className="relative overflow-hidden bg-primary-500 text-white"
          style={{
            borderBottomLeftRadius: "50% min(6rem, 12vw)",
            borderBottomRightRadius: "50% min(6rem, 12vw)",
            paddingBottom: "calc(min(100%, 64rem) * 0.3 + 2.5rem)",
          }}
        >
        <img
          src="/finance-logo.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-8 -right-28 h-[26rem] w-[26rem] opacity-[0.08] brightness-0 invert"
        />

        <div className="relative mx-auto max-w-7xl px-4 pt-14 text-center sm:px-6 sm:pt-20">
          <div className="mx-auto max-w-5xl space-y-6">
            <h1 className="text-3xl font-bold leading-[1.1] tracking-tight sm:text-4xl md:text-5xl lg:whitespace-nowrap xl:text-6xl">
              Know where every rupiah goes.
            </h1>
            <p className="mx-auto max-w-4xl text-base leading-relaxed text-primary-100 sm:text-lg">
              Personal finance built from your bank e-statements. Import a PDF, check every balance, and
              see spending, bills, budgets and investments in one calm place.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Ctas
                onBrand
                signedIn={signedIn}
                onOpenDashboard={onOpenDashboard}
                onSignIn={onSignIn}
                onGetStarted={onGetStarted}
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-primary-100">
              <span>Reads PDF e-statements from</span>
              <span className="flex items-center gap-1.5">
                {STATEMENT_BANKS.map((b) => (
                  <span key={b} title={b}>
                    <BankLogo name={b} size={24} />
                  </span>
                ))}
              </span>
            </div>
          </div>
        </div>
        </div>

        {/* MacBook Pro mockup (sample data), fully visible: top half over the blue, bottom half on white */}
        <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 sm:pb-16">
          <div className="relative z-10 mx-auto max-w-5xl" style={{ marginTop: "calc(min(100%, 64rem) * -0.3)" }}>
            <img
              src="/landing-macbook.webp"
              alt="Fidom Summary screen on a laptop, showing income, spending, budget and reconciliation for the month, with sample data"
              width={2000}
              height={1211}
              className="block w-full drop-shadow-[0_20px_30px_rgba(9,21,51,0.14)]"
            />

            {/* Floating process cards (wide screens only, they would cover the screen otherwise) */}
            {/* Left: two statements being read, one after the other (animations in index.css, lp-*) */}
            <div
              aria-hidden="true"
              className="absolute top-[22%] hidden w-56 rounded-2xl bg-white p-3.5 shadow-[0_12px_32px_-8px_rgba(9,21,51,0.12)] ring-1 ring-gray-100 min-[1440px]:-left-48 min-[1440px]:block dark:bg-gray-900 dark:ring-gray-800"
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary-50 text-primary-500 dark:bg-primary-900/30 dark:text-primary-300">
                  <Upload className="h-3.5 w-3.5" />
                </span>
                Upload e-statements
              </div>
              <div className="mt-3 space-y-2">
                {[
                  { bank: "BCA", file: "BCA_December.pdf", n: "a" },
                  { bank: "Jago", file: "Jago_December.pdf", n: "b" },
                ].map((f) => (
                  <div key={f.file} className={`${previewRow} lp-file-${f.n} relative flex-col items-stretch gap-1.5`}>
                    <div className="flex min-w-0 items-center gap-2">
                      <BankLogo name={f.bank} size={22} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{f.file}</p>
                        <p className="text-xs text-gray-400">Read on this device</p>
                      </div>
                      <CheckCircle2 className={`lp-check-${f.n} h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400`} />
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                      <span className={`lp-bar-${f.n} block h-full origin-left rounded-full bg-primary-500`} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: reconciliation filling in segment by segment */}
            <div
              aria-hidden="true"
              className="absolute top-[52%] hidden w-60 rounded-2xl bg-white p-3.5 shadow-[0_12px_32px_-8px_rgba(9,21,51,0.12)] ring-1 ring-gray-100 min-[1440px]:-right-28 min-[1440px]:block dark:bg-gray-900 dark:ring-gray-800"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold">December reconciliation</span>
                <span className="text-gray-500 dark:text-gray-400">
                  <strong className="tabular-nums text-gray-900 dark:text-white">3</strong> of 3
                </span>
              </div>
              <div className="mt-3 flex gap-1">
                {[1, 2, 3].map((i) => (
                  <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    <span className={`lp-seg-${i} block h-full origin-left rounded-full bg-emerald-500`} />
                  </span>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <BankLogo name="Jago" size={22} />
                <p className="min-w-0 flex-1 truncate text-xs font-semibold">Jago</p>
                <span className="lp-pop">
                  <StatusBadge tone="success" size="sm">
                    <CheckCircle2 className="h-3 w-3" />
                    Reconciled
                  </StatusBadge>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section aria-labelledby="features-title" className="border-t border-gray-100 bg-gray-50 dark:border-gray-900 dark:bg-gray-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="max-w-xl space-y-2">
            <h2 id="features-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
              Everything your month needs
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              One system from statement to summary. No spreadsheets to keep in sync.
            </p>
          </div>
          {/* Phone: swipeable row with the next card peeking in. From sm: grid. */}
          <ul className="scrollbar-hide -mx-4 mt-10 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
            {FEATURES.map(({ art: Art, title, body }) => (
              <li
                key={title}
                className="w-[78%] shrink-0 snap-start rounded-2xl border border-gray-100 bg-white p-4 sm:w-auto sm:shrink dark:border-gray-800 dark:bg-gray-900"
              >
                {/* Inset panel: blue fading to transparent, framed by the white card */}
                <div className="flex h-full flex-col gap-5 rounded-lg bg-linear-to-b from-primary-100/80 to-transparent p-4 dark:from-primary-900/30">
                  <div className="flex justify-center pt-2">
                    <Art size={88} bare />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <p className="text-sm leading-relaxed text-gray-500 dark:text-gray-400">{body}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* See Fidom in action */}
      <section aria-labelledby="action-title" className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="max-w-xl space-y-2">
          <h2 id="action-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
            See Fidom in action
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            A look at the screens you will use every month. Sample data shown.
          </p>
        </div>
        <ul className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
          {SHOWCASE.map(({ preview: Preview, title, body }) => (
            <li
              key={title}
              className="flex min-w-0 flex-col rounded-2xl border border-gray-100 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
            >
              <div className="rounded-lg bg-linear-to-b from-primary-100/80 to-transparent p-4 dark:from-primary-900/30">
                <Preview />
              </div>
              <div className="space-y-1 px-1 pb-1 pt-4">
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="text-sm leading-relaxed text-gray-500 dark:text-gray-400">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section aria-labelledby="steps-title" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-xl space-y-2">
          <h2 id="steps-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
            Three steps, once a month
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Import, check, done. The rest of your month follows from one statement.
          </p>
        </div>
        <ol className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
          {STEPS.map(({ preview: Preview, title, body }, i) => (
            <li
              key={title}
              className="relative flex min-w-0 flex-col rounded-2xl border border-gray-100 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
            >
              {/* Inset panel, same as the feature cards */}
              <div className="rounded-lg bg-linear-to-b from-primary-100/80 to-transparent p-4 dark:from-primary-900/30">
                <Preview />
              </div>
              <div className="flex gap-3 px-1 pb-1 pt-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-500 text-sm font-bold text-white">
                  {i + 1}
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-gray-500 dark:text-gray-400">{body}</p>
                </div>
              </div>
              {i < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-[18px] top-1/2 z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-gray-100 bg-white text-gray-400 md:flex dark:border-gray-800 dark:bg-gray-900"
                >
                  <ChevronRight className="h-4 w-4" />
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>

      {/* Privacy */}
      <section id="privacy" aria-labelledby="privacy-title" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        {/* Double card like the feature cards: white frame, inset blue-to-transparent panel */}
        <div className="rounded-3xl border border-gray-100 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
        <div className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-2xl bg-linear-to-b from-primary-100/80 to-transparent p-6 sm:p-8 lg:grid-cols-2 lg:gap-10 dark:from-primary-900/30">
          <div className="space-y-4">
            <PrivacyIllustration />
            <div className="space-y-2">
              <h2 id="privacy-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
                Private by design
              </h2>
              <p className="max-w-md text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                Your finances are yours. Statements are read in your browser and never uploaded. Only the
                rows you confirm are saved, encrypted with your own master password, and synced across your
                devices.
              </p>
            </div>
          </div>
          <div>
            <ul className="grid gap-2.5">
              {PRIVACY_POINTS.map(({ icon: Icon, tone, title, body }) => (
                <li
                  key={title}
                  className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-[0_8px_24px_-12px_rgba(9,21,51,0.12)] dark:border-gray-800 dark:bg-gray-800/60 dark:shadow-none"
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <p className="text-sm leading-relaxed text-gray-500 dark:text-gray-400">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-title" className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
        <h2 id="faq-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
          Questions, answered
        </h2>
        <div className="mt-8 divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-900">
          {FAQS.map(({ q, a }) => (
            <details key={q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronRight className="h-4 w-4 shrink-0 text-gray-400 transition-transform group-open:rotate-90" />
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA: brand-blue block, same language as the hero */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-primary-500 px-6 py-10 text-white sm:px-10 sm:py-12">
          <img
            src="/finance-logo.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 opacity-[0.1] brightness-0 invert"
          />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto] lg:gap-12">
            <div className="space-y-3">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready to close this month?</h2>
              <p className="max-w-lg text-sm leading-relaxed text-primary-100 sm:text-base">
                {signedIn
                  ? "Pick up where you left off."
                  : "Upload one e-statement and see every balance reconciled. Create an account in a minute, or sign in to pick up where you left off."}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-primary-100">
                <span>Reads PDF e-statements from</span>
                <span className="flex items-center gap-1.5">
                  {STATEMENT_BANKS.map((b) => (
                    <span key={b} title={b}>
                      <BankLogo name={b} size={24} />
                    </span>
                  ))}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Ctas
                onBrand
                signedIn={signedIn}
                onOpenDashboard={onOpenDashboard}
                onSignIn={onSignIn}
                onGetStarted={onGetStarted}
              />
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer className="border-t border-gray-100 dark:border-gray-900">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-gray-500 sm:flex-row sm:px-6">
        <span className="flex items-center gap-2">
          <img src="/finance-logo.png" alt="" className="h-5 w-5 object-contain" />
          Fidom · Personal Finance
        </span>
        <nav aria-label="Footer" className="flex items-center gap-4">
          <a href="#steps-title" className="hover:text-gray-600 dark:hover:text-gray-200">How it works</a>
          <a href="#privacy" className="hover:text-gray-600 dark:hover:text-gray-200">Privacy</a>
          <a href="#faq" className="hover:text-gray-600 dark:hover:text-gray-200">FAQ</a>
        </nav>
      </div>
    </footer>
  </div>
);
