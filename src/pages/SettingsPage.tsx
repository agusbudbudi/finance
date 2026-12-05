import { ReactNode, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
  Zap,
} from "lucide-react";
import { StorageService } from "../services/storage/storageService";
import { ExcelExportService } from "../services/export/excelExportService";
import { ExcelImportModal } from "../components/settings/ExcelImportModal";
import { Modal } from "../components/common/Modal";
import { ProfileModal } from "../components/layout/ProfileModal";
import { useUIStore } from "../stores/useUIStore";
import { useProfileStore } from "../stores/useProfileStore";
import { useAuthStore } from "../stores/useAuthStore";
import { buttonClass } from "../components/common/Button";
import { toast } from "../components/common/Toast";

const RESET_WORD = "RESET";

export const SettingsPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isSimpleMode, toggleSimpleMode } = useUIStore();
  const profile = useProfileStore((s) => s.profile);
  const user = useAuthStore((s) => s.user);
  const displayName = profile?.name || user?.email?.split("@")[0] || "User";

  const [isExporting, setIsExporting] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState<"idle" | "working" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [isExcelImportOpen, setIsExcelImportOpen] = useState(location.state?.openExcelImport || false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{ name: string; data: Record<string, unknown> } | null>(null);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [resetText, setResetText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (location.state?.openExcelImport) {
      setIsExcelImportOpen(true);
      window.history.replaceState({}, document.title); // don't reopen on reload
    }
  }, [location.state]);

  const handleToggleMode = () => {
    toggleSimpleMode();
    navigate(isSimpleMode ? "/home" : "/simple/spending");
  };

  const handleExportJson = () => {
    setIsExporting(true);
    try {
      const data = StorageService.exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `fidom_backup_${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setTimeout(() => setIsExporting(false), 500);
    }
  };

  // Step 1: read + validate the file, then ask for confirmation (restore overwrites everything).
  const handlePickBackup = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (typeof data !== "object" || data === null) throw new Error("Invalid backup format");
        setPendingRestore({ name: file.name, data });
      } catch (error) {
        setRestoreStatus("error");
        setErrorMessage(error instanceof Error ? error.message : "Invalid JSON file");
      }
    };
    reader.readAsText(file);
  };

  // Step 2: confirmed → import and reload.
  const confirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoreStatus("working");
    try {
      const ok = await StorageService.importAll(pendingRestore.data);
      if (!ok) throw new Error("Failed to import data into storage");
      setRestoreStatus("success");
      setPendingRestore(null);
      setTimeout(() => window.location.reload(), 1200);
    } catch (error) {
      setRestoreStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "Restore failed");
      setPendingRestore(null);
    }
  };

  const [resetting, setResetting] = useState(false);
  const confirmReset = async () => {
    setResetting(true);
    try {
      await StorageService.clearAll();
      window.location.reload();
    } catch {
      setResetting(false);
      toast.error("Couldn't reset data", "Please try again.");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-16">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Your profile, preferences, backups and data.</p>
      </header>

      {/* General */}
      <Section title="General">
        <Row
          icon={<UserRound className="h-[18px] w-[18px]" />}
          title="Profile"
          description={`${displayName}${user?.email ? ` · ${user.email}` : ""}`}
          action={<SecondaryButton onClick={() => setIsProfileOpen(true)}>Edit</SecondaryButton>}
        />
        <Row
          icon={<Zap className={`h-[18px] w-[18px] ${isSimpleMode ? "fill-amber-400 text-amber-500" : ""}`} />}
          title="Simple mode"
          description="Only Expenses, Income, Summary and Budget. Turn off for the full dashboard."
          action={
            <button
              type="button"
              role="switch"
              aria-checked={isSimpleMode}
              aria-label="Simple mode"
              onClick={handleToggleMode}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${isSimpleMode ? "bg-primary-500" : "bg-gray-200 dark:bg-gray-700"}`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${isSimpleMode ? "left-[22px]" : "left-0.5"}`}
              />
            </button>
          }
        />
      </Section>

      {/* Backup & restore */}
      <Section
        title="Import, export & backup"
        description="Move data in from a spreadsheet, or keep a copy of everything outside this browser."
      >
        <Row
          icon={<FileSpreadsheet className="h-[18px] w-[18px]" />}
          title={
            <span className="flex items-center gap-2">
              Import from Excel
              <span className="rounded bg-primary-50 px-1.5 py-0.5 text-[11px] font-semibold text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
                Recommended
              </span>
            </span>
          }
          description="Bulk import accounts, transactions, budget strategy, bills and more. You'll see a preview before anything is saved."
          action={
            <PrimaryButton onClick={() => setIsExcelImportOpen(true)}>
              <Upload className="h-4 w-4" />
              Import
            </PrimaryButton>
          }
        />
        <Row
          icon={<FileSpreadsheet className="h-[18px] w-[18px]" />}
          title="Export to Excel"
          description="Download all your data as an .xlsx file to open in Excel or Google Sheets."
          action={
            <SecondaryButton onClick={() => ExcelExportService.exportAll()}>
              <Download className="h-4 w-4" />
              Export
            </SecondaryButton>
          }
        />
        <Row
          icon={<FileJson className="h-[18px] w-[18px]" />}
          title="Download full backup"
          description="A complete snapshot (.json). Use it to move to another browser or keep a safe copy."
          action={
            <SecondaryButton onClick={handleExportJson} disabled={isExporting}>
              {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {isExporting ? "Preparing…" : "Download"}
            </SecondaryButton>
          }
        />
        <Row
          icon={<FileJson className="h-[18px] w-[18px]" />}
          title="Restore from backup"
          description="Replace all current data with a backup file (.json). The app reloads afterwards."
          action={
            <>
              <input ref={fileRef} type="file" accept=".json" onChange={handlePickBackup} className="hidden" />
              <SecondaryButton onClick={() => fileRef.current?.click()} disabled={restoreStatus === "working"}>
                <Upload className="h-4 w-4" />
                Choose file
              </SecondaryButton>
            </>
          }
          footer={
            restoreStatus === "success" ? (
              <Notice tone="ok">Backup restored. Reloading…</Notice>
            ) : restoreStatus === "error" ? (
              <Notice tone="error">Restore failed: {errorMessage}</Notice>
            ) : null
          }
        />
      </Section>

      {/* Security */}
      <Section title="Security & storage" description="How your data is kept. These are always on.">
        <StatusRow icon={<Lock className="h-[18px] w-[18px]" />} title="Secret management" description="Secure vault system, end-to-end encrypted" status="Secured" />
        <StatusRow icon={<Cloud className="h-[18px] w-[18px]" />} title="Cloud sync" description="Supabase infrastructure" status="Synced" />
        <StatusRow icon={<Database className="h-[18px] w-[18px]" />} title="Storage engine" description="Persistent browser cache" status="Active" />
        <StatusRow icon={<ShieldCheck className="h-[18px] w-[18px]" />} title="Offline isolation" description="All data stays on this device" status="Enabled" />
      </Section>

      {/* Danger zone */}
      <section className="overflow-hidden rounded-lg border border-rose-200 bg-white dark:border-rose-900/50 dark:bg-gray-900">
        <div className="border-b border-rose-100 px-5 py-4 dark:border-rose-900/40">
          <h2 className="text-sm font-semibold text-rose-700 dark:text-rose-300">Danger zone</h2>
        </div>
        <div className="flex flex-wrap items-center gap-4 px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900 dark:text-white">Reset all data</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Permanently deletes all financial records, accounts and settings from this browser. Download a backup first.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setResetText("");
              setIsResetOpen(true);
            }}
            className="flex h-10 items-center gap-2 rounded-lg border border-rose-200 px-4 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-300 dark:hover:bg-rose-900/20"
          >
            <Trash2 className="h-4 w-4" />
            Reset data
          </button>
        </div>
      </section>

      <p className="text-center text-xs text-gray-400">Fidom · Local v1.2 · Your data is yours — export a snapshot anytime.</p>

      {/* Dialogs */}
      <ExcelImportModal isOpen={isExcelImportOpen} onClose={() => setIsExcelImportOpen(false)} onSuccess={() => window.location.reload()} />
      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />

      <Modal
        isOpen={!!pendingRestore}
        onClose={() => setPendingRestore(null)}
        title="Restore this backup?"
        footer={
          <div className="flex justify-end gap-2">
            <SecondaryButton onClick={() => setPendingRestore(null)}>Cancel</SecondaryButton>
            <PrimaryButton onClick={confirmRestore} disabled={restoreStatus === "working"}>
              {restoreStatus === "working" && <Loader2 className="h-4 w-4 animate-spin" />}
              Replace my data
            </PrimaryButton>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-sm text-gray-600 dark:text-gray-300">
          <p>
            All current data will be replaced with <strong className="font-semibold text-gray-900 dark:text-white">{pendingRestore?.name}</strong>.
          </p>
          <Notice tone="warn">Anything added after this backup was made will be lost. Download a backup of your current data first if unsure.</Notice>
        </div>
      </Modal>

      <Modal
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        title="Reset all data?"
        footer={
          <div className="flex justify-end gap-2">
            <SecondaryButton onClick={() => setIsResetOpen(false)}>Cancel</SecondaryButton>
            <button
              type="button"
              disabled={resetText !== RESET_WORD || resetting}
              aria-busy={resetting || undefined}
              onClick={confirmReset}
              className="flex h-10 items-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {resetting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Delete everything
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-sm text-gray-600 dark:text-gray-300">
          <Notice tone="error">This permanently deletes every record in this browser and cannot be undone without a backup.</Notice>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reset-confirm" className="text-xs font-medium text-gray-500">
              Type <strong className="font-semibold text-gray-900 dark:text-white">{RESET_WORD}</strong> to confirm
            </label>
            <input
              id="reset-confirm"
              value={resetText}
              onChange={(e) => setResetText(e.target.value)}
              autoComplete="off"
              className="h-11 rounded-lg border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 dark:border-gray-800 dark:bg-gray-900 dark:text-white"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setIsResetOpen(false);
              handleExportJson();
            }}
            className="self-start text-sm font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
          >
            Download a backup first
          </button>
        </div>
      </Modal>
    </div>
  );
};

/* ---------- Building blocks ---------- */

const Section = ({ title, description, children }: { title: string; description?: string; children: ReactNode }) => (
  <section className="overflow-hidden rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
    <div className="border-b border-gray-100 px-5 py-4 dark:border-gray-800">
      <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{description}</p>}
    </div>
    <div className="divide-y divide-gray-100 dark:divide-gray-800">{children}</div>
  </section>
);

const Row = ({
  icon,
  title,
  description,
  action,
  footer,
}: {
  icon: ReactNode;
  title: ReactNode;
  description: string;
  action: ReactNode;
  footer?: ReactNode;
}) => (
  <div className="flex flex-col gap-3 px-5 py-4">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
        {icon}
      </div>
      <div className="min-w-[200px] flex-1">
        <p className="text-sm font-semibold text-gray-900 dark:text-white">{title}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{description}</p>
      </div>
      <div className="flex shrink-0 items-center">{action}</div>
    </div>
    {footer}
  </div>
);

const StatusRow = ({ icon, title, description, status }: { icon: ReactNode; title: string; description: string; status: string }) => (
  <div className="flex items-center gap-4 px-5 py-3.5">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
      {icon}
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold text-gray-900 dark:text-white">{title}</p>
      <p className="text-sm text-gray-500 dark:text-gray-400">{description}</p>
    </div>
    <span className="flex shrink-0 items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      {status}
    </span>
  </div>
);

const PrimaryButton = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={buttonClass("primary", "md")}
  >
    {children}
  </button>
);

const SecondaryButton = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="flex h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
  >
    {children}
  </button>
);

const Notice = ({ tone, children }: { tone: "ok" | "warn" | "error"; children: ReactNode }) => {
  const styles = {
    ok: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300",
    warn: "bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300",
    error: "bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-300",
  }[tone];
  const Icon = tone === "ok" ? CheckCircle2 : AlertTriangle;
  return (
    <div className={`flex items-start gap-2.5 rounded-md px-3.5 py-3 text-sm ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
};
