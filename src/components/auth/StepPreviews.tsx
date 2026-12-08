import { CheckCircle2, FileText, History, Loader2, TriangleAlert, Upload } from "lucide-react";
import { BankLogo } from "../common/BankLogo";
import { StatusBadge } from "../common/StatusBadge";
import { CategoryIllustration } from "../simple-mode/CategoryIllustration";
import { formatCurrency } from "../../utils/formatters";
import "./stepAnimations.css";

/**
 * Looping illustrations for "Three steps, once a month". Same components and classes as the app,
 * dummy data. The timeline lives in stepAnimations.css (9s per loop). Every animated layer's base
 * style is the finished state, so with reduced motion the final result is shown, still.
 */

const row =
  "flex min-w-0 items-center gap-2.5 rounded-lg border border-gray-100 bg-white px-2.5 py-2 dark:border-gray-800 dark:bg-gray-900";
const stack = "grid justify-items-end [&>*]:[grid-area:1/1]";

const Pointer = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" className="drop-shadow-sm" aria-hidden="true">
    <path
      d="M5 3l14 8-6 1.8L10.5 19 5 3z"
      className="fill-gray-900 stroke-white dark:fill-white dark:stroke-gray-900"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

const Checking = ({ className }: { className: string }) => (
  <StatusBadge size="sm" className={className}>
    <Loader2 className="h-3 w-3 animate-spin" />
    Checking
  </StatusBadge>
);

/** 1. Drop zone, click "Choose file", pick a statement, it is read and uploaded. */
export const UploadStep = () => (
  <div className="relative h-[176px] overflow-hidden" aria-hidden="true">
    {/* Drop zone */}
    <div className="st1-drop absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-primary-300 bg-white/70 dark:border-primary-700 dark:bg-gray-900/50">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
        <Upload className="h-4 w-4" />
      </span>
      <p className="text-[13px] font-medium text-primary-600 dark:text-primary-300">Drop your PDF here</p>
      <span className="st1-btn inline-flex h-8 items-center rounded-lg bg-primary-500 px-3.5 text-[13px] font-semibold text-white">
        Choose file
      </span>
    </div>

    {/* File picker */}
    <div className="st1-picker absolute left-1/2 top-2 w-[86%] -translate-x-1/2 overflow-hidden rounded-xl border border-gray-100 bg-white p-1 shadow-[0_12px_32px_-8px_rgba(9,21,51,0.25)] dark:border-gray-800 dark:bg-gray-900">
      {[
        { file: "BCA_December.pdf", bank: "BCA", pick: true },
        { file: "Jago_November.pdf", bank: "Jago", pick: false },
        { file: "Notes.txt", bank: "", pick: false },
      ].map((f) => (
        <div key={f.file} className="relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] font-medium text-gray-900 dark:text-white">
          {f.pick && <span className="st1-hl absolute inset-0 rounded-lg bg-primary-100/80 dark:bg-primary-900/40" />}
          <span className="relative flex items-center gap-2">
            {f.bank ? <BankLogo name={f.bank} size={20} /> : <FileText className="h-5 w-5 text-gray-400" />}
            {f.file}
          </span>
        </div>
      ))}
    </div>

    {/* Uploaded file */}
    <div className="st1-done absolute inset-0 flex items-center">
      <div className={`${row} w-full flex-col items-stretch gap-2.5 p-3`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <BankLogo name="BCA" size={26} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">BCA_December.pdf</p>
            <p className="relative h-[18px] text-[12px]">
              <span className="st1-read absolute inset-0 text-gray-400">Reading on this device</span>
              <span className="st1-ok absolute inset-0 font-medium text-emerald-600 dark:text-emerald-400">
                Uploaded, 86 rows found
              </span>
            </p>
          </div>
          <CheckCircle2 className="st1-check h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
          <span className="st1-bar block h-full rounded-full bg-emerald-500" />
        </div>
      </div>
    </div>

    {/* Pointer */}
    <span className="st1-cursor pointer-events-none absolute z-10 -translate-x-1 -translate-y-1">
      <Pointer />
    </span>
  </div>
);

/** 2. The review list: each row settles as saved, already imported or skipped. */
export const ReviewStep = () => (
  <div className="flex h-[176px] flex-col justify-center gap-2" aria-hidden="true">
    {/* Saved */}
    <div className={`${row} st2-row-1 relative`}>
      <span className="st2-flash pointer-events-none absolute inset-0 rounded-lg ring-2 ring-emerald-400/70" />
      <CategoryIllustration category="Food & Beverage" size={30} />
      <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-gray-900 dark:text-white">Kopi pagi</p>
      <span className="shrink-0 text-[13px] font-semibold tabular-nums text-gray-900 dark:text-white">−{formatCurrency(28000)}</span>
      <span className={`${stack} w-[92px]`}>
        <Checking className="st2-pend-1" />
        <StatusBadge size="sm" tone="success" className="st2-fin-1">
          <CheckCircle2 className="h-3 w-3" />
          Saved
        </StatusBadge>
      </span>
    </div>

    {/* Already imported */}
    <div className={`${row} st2-row-2 relative overflow-hidden`}>
      <span className="st2-dup pointer-events-none absolute inset-0 bg-sky-50/80 dark:bg-sky-900/20" />
      <span className="relative flex min-w-0 flex-1 items-center gap-2.5">
        <CategoryIllustration category="Transportation" size={30} />
        <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-gray-900 dark:text-white">Ojek online</p>
        <span className="shrink-0 text-[13px] font-semibold tabular-nums text-gray-900 dark:text-white">−{formatCurrency(16500)}</span>
      </span>
      <span className={`${stack} relative w-[92px]`}>
        <Checking className="st2-pend-2" />
        <StatusBadge size="sm" tone="info" className="st2-fin-2">
          <History className="h-3 w-3" />
          Imported
        </StatusBadge>
      </span>
    </div>

    {/* Skipped */}
    <div className={`${row} st2-row-3`}>
      <CategoryIllustration category="Food & Beverage" size={30} />
      <p className="relative min-w-0 flex-1 truncate text-[13px] font-semibold text-gray-900 dark:text-white">
        Makan siang
        <span className="st2-strike absolute left-0 top-1/2 h-px w-full bg-gray-500 dark:bg-gray-400" />
      </p>
      <span className="shrink-0 text-[13px] font-semibold tabular-nums text-gray-900 dark:text-white">−{formatCurrency(45000)}</span>
      <span className={`${stack} w-[92px]`}>
        <Checking className="st2-pend-3" />
        <StatusBadge size="sm" tone="warning" className="st2-fin-3">Skipped</StatusBadge>
      </span>
    </div>

    <p className="st2-sum text-center text-[12px] text-gray-500 dark:text-gray-400">
      1 saved · 1 already imported · 1 skipped
    </p>
  </div>
);

/** 3. Month check: two accounts reconcile, one does not match. */
export const MonthStep = () => (
  <div className="flex h-[176px] flex-col justify-center gap-2" aria-hidden="true">
    <div className="px-0.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold text-gray-900 dark:text-white">December check</span>
        <span className="relative h-[18px] min-w-[104px] text-right text-[12px]">
          <span className="st3-count-a absolute inset-0 text-gray-400">Checking...</span>
          <span className="st3-count-b absolute inset-0 text-gray-500 dark:text-gray-400">
            <strong className="tabular-nums text-gray-900 dark:text-white">2</strong> of 3 reconciled
          </span>
        </span>
      </div>
      <div className="mt-1.5 flex gap-1">
        {["bg-emerald-500", "bg-emerald-500", "bg-amber-500"].map((c, i) => (
          <span key={i} className="h-1.5 flex-1 rounded-full bg-gray-100 dark:bg-gray-800">
            <span className={`st3-seg-${i + 1} block h-full rounded-full ${c}`} />
          </span>
        ))}
      </div>
    </div>

    {[
      { bank: "BCA", tone: "success" as const, label: "Reconciled" },
      { bank: "Jago", tone: "success" as const, label: "Reconciled" },
      { bank: "SeaBank", tone: "warning" as const, label: "Off by Rp 25.000" },
    ].map((a, i) => (
      <div key={a.bank} className={`${row} st3-row-${i + 1} py-1.5`}>
        <BankLogo name={a.bank} size={22} />
        <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-gray-900 dark:text-white">{a.bank}</p>
        <span className={`${stack} ${i === 2 ? "w-[132px]" : "w-[96px]"}`}>
          <Checking className={`st3-pend-${i + 1}`} />
          <StatusBadge size="sm" tone={a.tone} className={`st3-fin-${i + 1}`}>
            {a.tone === "success" ? <CheckCircle2 className="h-3 w-3" /> : <TriangleAlert className="h-3 w-3" />}
            {a.label}
          </StatusBadge>
        </span>
      </div>
    ))}
  </div>
);
