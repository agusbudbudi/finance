import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, FileText, History, Info, Loader2, Lock, Search, Upload } from "lucide-react";
import { addDays, format, parseISO } from "date-fns";
import { Modal } from "../common/Modal";
import { Select } from "../common/Select";
import { Checkbox } from "../common/Checkbox";
import { toast } from "../common/Toast";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { useStatementStore } from "../../stores/useStatementStore";
import { useProfileStore } from "../../stores/useProfileStore";
import { useAccountsStore } from "../../stores/useAccountsStore";
import { resolveAccount } from "../../utils/accountBalance";
import { useSimpleModeConfig } from "../../hooks/useSimpleModeConfig";
import { looksLikeJago, parseJagoStatement } from "../../services/import/jagoStatementParser";
import { looksLikeBca, parseBcaStatement } from "../../services/import/bcaStatementParser";
import { looksLikeBcaCard, parseBcaCardStatement } from "../../services/import/bcaCardStatementParser";
import { looksLikeSeabank, parseSeabankStatement } from "../../services/import/seabankStatementParser";
import { looksLikeBlu, parseBluStatement } from "../../services/import/bluStatementParser";
import type { ParsedStatement, StatementBank, StatementRow } from "../../services/import/statementTypes";
import type { SimpleTransaction } from "../../types/simpleTransaction";
import { suggestCategory } from "../../services/import/categorySuggest";
import { CategoryIllustration, parseSubCategoryValue, subCategoryOptions, subCategoryValue } from "./CategoryIllustration";
import { BankLogo } from "../common/BankLogo";
import { EmptyState } from "../common/EmptyState";
import { StatusBadge } from "../common/StatusBadge";
import { plural } from "../../utils/plural";
import { ImportRowStatus, type RowImportStatus } from "./ImportRowStatus";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Bank picked in the chooser. Omit to accept any supported statement (auto-detect). */
  bank?: StatementBank;
}

type Step = "pick" | "password" | "reading" | "preview" | "importing";

interface Draft {
  key: string;
  row: StatementRow;
  include: boolean;
  type: "expense" | "income";
  category: string;
  subCategory: string;
  description: string;
  /** Matched existing transaction id (same externalId), checking it updates instead of duplicating. */
  existingId?: string;
  /**
   * exact: already imported · possible: entered by hand · transfer: an own-account transfer already
   * recorded that already moves money into this bank, so this row would count it twice.
   */
  duplicate: "exact" | "possible" | "transfer" | null;
  /**
   * The other leg of this own-account transfer is recorded, but it doesn't move money for this bank.
   * The row is imported for this bank's side only, without a counterparty, so the other account
   * isn't credited a second time.
   */
  otherLegRecorded?: boolean;
  guessed: boolean;
}

const rp = (n: number) => `Rp ${Math.abs(n).toLocaleString("id-ID")}`;

const OWN_TRANSFER = "Account Transfer";
/** A row whose money is already counted through the other side's record: importing it always double-counts. */
const isLocked = (d: Draft) => d.duplicate === "transfer";

/** Credit card e-statements: charges become card expenses (fromCC), not bank spending. */
const isCardStatement = (bank: StatementBank) => bank === "BCA Card";

const shiftDay = (date: string, days: number) => format(addDays(parseISO(date), days), "yyyy-MM-dd");

export const StatementImportModal = ({ isOpen, onClose, bank: expectedBank }: Props) => {
  const { transactions, addTransaction, updateTransaction } = useSimpleTransactionStore();
  const { saveStatement } = useStatementStore();
  const ownName = useProfileStore((s) => s.profile?.name);
  const accounts = useAccountsStore((s) => s.accounts);
  const { config } = useSimpleModeConfig();
  const fileRef = useRef<HTMLInputElement>(null);
  // Simple Mode card the statement's charges are filed under (e.g. "BCA CC").
  const cardName = (config?.creditCards ?? []).find((c) => /\bbca\b/i.test(c)) ?? config?.creditCards?.[0] ?? "BCA CC";

  const [step, setStep] = useState<Step>("pick");
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");
  const [statement, setStatement] = useState<ParsedStatement | null>(null);
  const bank = statement?.bank ?? expectedBank ?? "Jago";
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  // Bumped on every reset so a PDF read that finishes after the modal was closed/reset is ignored.
  const readToken = useRef(0);
  // Progress per draft key while importing (and after a failed run, until the next one).
  const [rowStatus, setRowStatus] = useState<Record<string, RowImportStatus>>({});

  const reset = () => {
    readToken.current++;
    setStep("pick");
    setFile(null);
    setPassword("");
    setPasswordError("");
    setError("");
    setStatement(null);
    setDrafts([]);
    setProgress(0);
    setRowStatus({});
  };

  const close = () => {
    if (step === "importing") return;
    reset();
    onClose();
  };

  const buildDrafts = (st: ParsedStatement): Draft[] => {
    const existingByExtId = new Map<string, SimpleTransaction>();
    for (const t of transactions) {
      if (t.externalId && !existingByExtId.has(t.externalId)) existingByExtId.set(t.externalId, t);
    }
    const isCard = isCardStatement(st.bank);
    // Card credits (bill payments, refunds) are never imported: the payment is recorded from the bank side.
    return st.rows.filter((r) => !r.cardCredit).map((r, i) => {
        // Internal rows (own-account transfers between main account & pockets) are kept
        // so they can be reconciled as Account Transfer instead of being silently dropped.
        const type =
          r.kind === "internal" ? (r.amount < 0 ? "expense" : "income") : r.kind === "income" ? "income" : "expense";
        const amount = Math.abs(r.amount);
        const existing = r.externalId ? existingByExtId.get(r.externalId) : undefined;
        const exact = !!existing;
        // Same day + amount + bank, entered by hand or via Excel → probably the same transaction.
        const possible =
          !exact &&
          transactions.some(
            (t) =>
              !t.externalId &&
              t.date === r.date &&
              t.amount === amount &&
              (isCard
                ? t.type === "expense" && !!t.fromCC && (t.creditCardName ?? "") === cardName
                : type === "expense"
                  ? t.fromBank === st.bank
                  : t.toBank === st.bank),
          );
        // Own-account transfer already recorded from the other bank's side: money left one bank on
        // day D and arrived at the other on D or D+1, same amount, filed under Account Transfer.
        // Only an expense leg naming this bank as destination already moves money here (an income
        // leg credits its own bank only, see transactionFlows), so only that one makes this row a
        // duplicate. Any other match means this bank's side is still missing.
        const legs = exact || possible || isCard
          ? []
          : transactions.filter((t) => {
              if (t.category !== OWN_TRANSFER || t.amount !== amount) return false;
              const tIsIncome = t.type === "income";
              if (type === "income" && !tIsIncome)
                return t.fromBank !== st.bank && (t.date === r.date || t.date === shiftDay(r.date, -1));
              if (type === "expense" && tIsIncome)
                return t.toBank !== st.bank && (t.date === r.date || t.date === shiftDay(r.date, 1));
              return false;
            });
        const transferSide = type === "income" && legs.some((t) => t.toBank === st.bank);
        const otherLegRecorded = !transferSide && legs.length > 0;
        const guess = existing
          ? null
          : suggestCategory(
            { type, merchant: r.counterparty, text: `${r.counterparty} ${r.notes}`, bankType: r.type, pocket: r.pocket, time: r.time, ownName },
            transactions,
            config,
          );
        // BCA / blu detail lines are mostly codes and refs; the parsed counterparty reads better.
        const defaultDescription =
          st.bank === "BCA" || st.bank === "BCA Card" || st.bank === "Blu" ? r.counterparty || r.type : r.notes || r.counterparty || r.type;
        return {
          key: `${r.externalId ?? "row"}-${i}`, // index keeps keys unique even if a statement repeats an #ID
          row: r,
          include: !exact && !possible && !transferSide,
          type,
          category: existing ? existing.category : transferSide || otherLegRecorded ? OWN_TRANSFER : (r.kind === "internal" ? OWN_TRANSFER : (guess?.category ?? "")),
          subCategory: existing ? existing.subCategory : transferSide || otherLegRecorded ? "Antar Rekening" : (guess?.subCategory ?? ""),
          description: existing?.description || defaultDescription,
          existingId: existing?.id,
          duplicate: exact ? "exact" : possible ? "possible" : transferSide ? "transfer" : null,
          otherLegRecorded,
          guessed: !existing && (transferSide || otherLegRecorded || !!guess),
        };
      });
  };

  const read = async (f: File, pw?: string) => {
    const token = ++readToken.current;
    setError("");
    setStep("reading");
    try {
      // pdf.js is large: load it only when a statement is actually imported.
      const { extractPdfText } = await import("../../services/import/pdfText");
      const segs = await extractPdfText(await f.arrayBuffer(), pw);
      if (token !== readToken.current) return; // modal was closed or reset meanwhile
      if (segs.length === 0) {
        setError("No text found in this PDF. Scanned statements aren't supported. Use the PDF downloaded from your bank's app.");
        setStep("pick");
        return;
      }
      const st = looksLikeJago(segs)
        ? parseJagoStatement(segs)
        : looksLikeBcaCard(segs)
          ? parseBcaCardStatement(segs)
          : looksLikeBca(segs)
          ? parseBcaStatement(segs)
          : looksLikeSeabank(segs)
            ? parseSeabankStatement(segs)
            : looksLikeBlu(segs)
              ? parseBluStatement(segs)
              : null;
      if (!st) {
        setError(
          expectedBank
            ? `This doesn't look like a ${expectedBank} e-statement. Use the original PDF from your ${expectedBank} app.`
            : "This doesn't look like a supported statement. Jago, BCA (account and credit card), SeaBank and blu e-statements are supported.",
        );
        setStep("pick");
        return;
      }
      if (expectedBank && st.bank !== expectedBank) {
        setError(`This is a ${st.bank} statement, not ${expectedBank}. Close this and choose "${st.bank} e-statement" instead.`);
        setStep("pick");
        return;
      }
      setStatement(st);
      setDrafts(buildDrafts(st));
      setStep("preview");
    } catch (err) {
      if (token !== readToken.current) return;
      const pwErr = err as { name?: string; reason?: string };
      if (pwErr?.name === "PdfPasswordError") {
        setPasswordError(pwErr.reason === "incorrect" ? "Incorrect password, try again." : "");
        setStep("password");
        return;
      }
      console.error(err);
      setError("Couldn't read this PDF. Make sure it's the original file from your bank's app.");
      setStep("pick");
    }
  };

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (!/\.pdf$/i.test(f.name)) {
      setError("Please choose a PDF file.");
      return;
    }
    setFile(f);
    read(f);
  };

  const update = (key: string, patch: Partial<Draft>) =>
    setDrafts((ds) => ds.map((d) => (d.key === key && !(isLocked(d) && patch.include) ? { ...d, ...patch } : d)));

  const included = drafts.filter((d) => d.include);
  const missing = included.filter((d) => !d.category || !d.subCategory).length;
  const selectable = drafts.filter((d) => !isLocked(d));
  const allSelected = selectable.length > 0 && selectable.every((d) => d.include);
  const toggleSelectAll = () => {
    const next = !allSelected;
    setDrafts((ds) => ds.map((d) => (isLocked(d) ? d : { ...d, include: next })));
  };
  const internalRows = statement?.rows.filter((r) => r.kind === "internal") ?? [];
  const cardCredits = statement?.rows.filter((r) => r.cardCredit) ?? [];
  const cardCreditTotal = cardCredits.reduce((t, r) => t + r.amount, 0);
  const failedChecks = statement?.checks.filter((c) => !c.ok) ?? [];
  const exactCount = drafts.filter((d) => d.duplicate === "exact").length;
  const possibleCount = drafts.filter((d) => d.duplicate === "possible").length;
  const transferCount = drafts.filter((d) => d.duplicate === "transfer").length;

  // For an own-account transfer, the other bank/account named in the row (e.g. "JAGO" in BCA,
  // or a Time deposit account for deposito placements/maturities).
  const otherBank = (d: Draft): string | undefined => {
    const stBank = statement?.bank ?? "";
    const norm = (s: string) => s.trim().toLowerCase();
    const stAccount = resolveAccount(accounts, stBank);
    const exclude = new Set([norm(stBank), stAccount ? norm(stAccount.name) : ""].filter(Boolean));

    const text = `${d.row.counterparty} ${d.row.notes} ${d.row.sourceDetail.join(" ")} ${d.row.type}`.toLowerCase();
    // A move between the main account and a pocket stays inside this bank. The text then holds the
    // pocket's name (e.g. "Dana Darurat" is a BCA pocket, not the DANA e-wallet), so only a separate
    // time deposit account can be the counterparty there.
    const internal = d.row.kind === "internal";
    const candidates = internal
      ? accounts.filter((a) => a.type === "deposit").map((a) => a.name)
      : [...new Set([...(config?.banks ?? []), ...accounts.map((a) => a.name)])];
    const direct = candidates
      .filter((b) => !exclude.has(norm(b)))
      .sort((a, b) => b.length - a.length) // "Mandiri Family" before "Mandiri"
      .find((b) => new RegExp(`\\b${b.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text));
    if (direct) return direct;

    if (d.category === OWN_TRANSFER && /\bdeposito\b/i.test(text) && !/\bbunga\b|interest|koreksi bunga|pajak/i.test(text)) {
      const bankNorm = norm(stBank);
      const deposits = accounts.filter((a) => a.type === "deposit" && !exclude.has(norm(a.name)));
      const byBank =
        deposits.find((a) => norm(a.bank) === bankNorm) ??
        deposits.find((a) => norm(a.name).includes(bankNorm) || norm(a.bank).includes(bankNorm));
      if (byBank) return byBank.name;

      // Also tolerate minor typos in the deposit account name (e.g. "seabnk deposito") when unambiguous.
      const otherKnownBanks = (config?.banks ?? []).map(norm).filter((b) => b && b !== bankNorm);
      const compatible = deposits.filter((a) => !otherKnownBanks.some((b) => norm(`${a.name} ${a.bank}`).includes(b)));
      if (compatible.length === 1) return compatible[0].name;
    }

    return undefined;
  };
  const allImported = drafts.length > 0 && exactCount === drafts.length;
  const totals = useMemo(
    () => ({
      out: included.filter((d) => d.type === "expense").reduce((s, d) => s + Math.abs(d.row.amount), 0),
      in: included.filter((d) => d.type === "income").reduce((s, d) => s + Math.abs(d.row.amount), 0),
    }),
    [included],
  );

  const doImport = async () => {
    if (!statement) return;
    setStep("importing");
    let count = 0;
    let added = 0;
    let updated = 0;
    let skipped = 0;
    const savedIds = new Map<string, string>();
    let current: string | null = null;
    setRowStatus(Object.fromEntries(included.map((d) => [d.key, "queued" as const])));
    const mark = (key: string, status: RowImportStatus) => setRowStatus((s) => ({ ...s, [key]: status }));

    /** True when the new fields are identical to the existing record, no DB write needed. */
    const sameAsExisting = (t: SimpleTransaction, f: {
      type: string; date: string; fromBank?: string | null; toBank?: string | null;
      amount: number; category: string; subCategory: string; description?: string | null;
      fromCC?: boolean; creditCardName?: string; externalId?: string | null; importSource?: string | null;
    }) =>
      t.type === f.type &&
      t.date === f.date &&
      (t.fromBank ?? "") === (f.fromBank ?? "") &&
      (t.toBank ?? "") === (f.toBank ?? "") &&
      t.amount === f.amount &&
      t.category === f.category &&
      t.subCategory === f.subCategory &&
      (t.description ?? "") === (f.description ?? "") &&
      (t.fromCC ?? false) === (f.fromCC ?? false) &&
      // Only card statements set a card; a bank row's saved card (e.g. the card a bill payment was for) is left alone.
      (f.creditCardName === undefined || (t.creditCardName ?? "") === f.creditCardName) &&
      (t.externalId ?? "") === (f.externalId ?? "") &&
      (t.importSource ?? "") === (f.importSource ?? "");

    try {
      for (const d of included) {
        current = d.key;
        mark(d.key, "saving");
        const amount = Math.abs(d.row.amount);
        const existing = d.existingId ? transactions.find((t) => t.id === d.existingId) : undefined;
        // When the other leg is already recorded it credits/debits the other bank itself; naming it
        // here too would move that money twice.
        const detectedOther = d.category === OWN_TRANSFER && !d.otherLegRecorded ? otherBank(d) : undefined;
        // Re-importing an internal row must not keep a wrong counterparty saved earlier (a pocket name
        // read as a bank); only a time deposit account survives.
        const prior = (name?: string | null) =>
          d.row.kind !== "internal" || resolveAccount(accounts, name ?? undefined)?.type === "deposit"
            ? (name ?? undefined)
            : undefined;
        const isCard = isCardStatement(statement.bank);
        const fields = {
          type: d.type,
          date: d.row.date,
          fromBank:
            isCard
              ? ""
              : d.type === "expense"
              ? statement.bank
              : d.category === OWN_TRANSFER
                ? (detectedOther ?? prior(existing?.fromBank) ?? "Outside")
                : "Outside",
          toBank:
            isCard
              ? undefined
              : d.type === "income"
              ? statement.bank
              : d.category === OWN_TRANSFER
                ? d.otherLegRecorded
                  ? undefined
                  : (detectedOther ?? prior(existing?.toBank))
                : undefined,
          amount,
          category: d.category,
          subCategory: d.subCategory,
          description: d.description,
          fromCC: isCard,
          ...(isCard ? { creditCardName: cardName } : {}),
          externalId: d.row.externalId,
          importSource: `${statement.bank.toLowerCase().replace(/\s+/g, "-")}-statement`,
        };

        if (existing) {
          if (sameAsExisting(existing, fields)) {
            // Identical to what's already stored, skip the DB write.
            skipped++;
          } else {
            await updateTransaction(existing.id, fields);
            updated++;
          }
          savedIds.set(d.key, existing.id);
        } else {
          const id = crypto.randomUUID();
          await addTransaction({
            id,
            ...fields,
            createdAt: new Date().toISOString(),
          });
          savedIds.set(d.key, id);
          added++;
        }

        mark(d.key, "done");
        current = null;
        count++;
        setProgress(count);
      }

      if (statement.month) {
        await saveStatement({
          bank: statement.bank,
          month: statement.month,
          openingBalance: statement.openingBalance,
          closingBalance: statement.closingBalance,
          fileName: file?.name ?? "",
          importedAt: new Date().toISOString(),
        });
      }
      const actionSummary =
        added > 0 && updated > 0
          ? `${added} imported, ${updated} updated${skipped > 0 ? `, ${skipped} unchanged` : ""} from ${statement.bank}`
          : updated > 0
            ? `${plural(updated, "transaction")} updated${skipped > 0 ? `, ${skipped} unchanged` : ""} from ${statement.bank}`
            : added > 0
              ? `${plural(added, "transaction")} imported from ${statement.bank}`
              : skipped > 0
                ? `Semua sudah ada (${skipped} transaksi), tidak ada yang berubah`
                : "";
      toast.success(actionSummary, `${isCardStatement(statement.bank) ? "New bill" : "Closing balance"} ${rp(statement.closingBalance)} saved for reconciliation.`);
      reset();
      onClose();
    } catch (err) {
      console.error(err);
      if (current) mark(current, "error");
      toast.error("Import stopped", `${count} of ${included.length} saved. Saved rows are now unchecked. Press Import again to retry the rest.`);
      setStep("preview");
      // Keep the user's edits; rows that were saved become "already imported" so a retry skips or updates them cleanly.
      setDrafts((ds) =>
        ds.map((d) =>
          savedIds.has(d.key)
            ? { ...d, include: false, existingId: savedIds.get(d.key), duplicate: "exact" as const }
            : d,
        ),
      );
    }
  };

  const updateCount = included.filter((d) => !!d.existingId).length;
  const newCount = included.length - updateCount;
  const submitLabel =
    newCount > 0 && updateCount > 0
      ? `Import ${newCount} · Update ${updateCount}`
      : updateCount > 0
        ? `Update ${plural(updateCount, "transaction")}`
        : `Import ${plural(newCount, "transaction")}`;

  const monthLabel = statement?.month ? format(parseISO(`${statement.month}-01`), "MMMM yyyy") : "Unknown month";

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title={expectedBank ? `Import ${expectedBank} e-statement` : "Import bank statement"}
      maxW={step === "preview" || step === "importing" ? "md:max-w-5xl" : "md:max-w-lg"}
      footer={
        step === "preview" || step === "importing" ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {missing > 0 && (
              <span className="mr-auto text-sm text-amber-700 dark:text-amber-300">
                {missing} selected {missing === 1 ? "row needs" : "rows need"} a category
              </span>
            )}
            {step === "importing" && (
              <span className="mr-auto text-sm text-gray-500">
                Saving {progress} / {included.length}…
              </span>
            )}
            <button
              type="button"
              onClick={close}
              disabled={step === "importing"}
              className="h-11 rounded-lg border border-gray-200 px-5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={doImport}
              disabled={included.length === 0 || missing > 0 || step === "importing"}
              className="flex h-11 items-center gap-2 rounded-lg bg-primary-500 px-5 text-sm font-semibold text-white hover:bg-primary-600 disabled:opacity-40"
            >
              {step === "importing" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {submitLabel}
            </button>
          </div>
        ) : undefined
      }
    >
      <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />

      {/* Step: pick */}
      {step === "pick" && (
        <div className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); pickFile(e.dataTransfer.files?.[0]); }}
            className={`flex h-48 w-full flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed transition-colors ${isDragging ? "border-primary-500 bg-primary-50/60 dark:bg-primary-900/20" : "border-gray-200 bg-gray-50/60 hover:border-primary-300 dark:border-gray-800 dark:bg-gray-900/40"
              }`}
          >
            {expectedBank ? (
              <BankLogo name={expectedBank} size={48} />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-50 text-primary-500 dark:bg-primary-900/30">
                <FileText className="h-6 w-6" />
              </div>
            )}
            <div className="text-center">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Drop your {expectedBank ? `${expectedBank} ` : ""}e-statement PDF here, or <span className="text-primary-600 dark:text-primary-400">browse</span>
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {expectedBank === "BCA"
                  ? "Rekening Tahapan e-statement from myBCA / KlikBCA"
                  : expectedBank === "BCA Card"
                    ? "Rekening Kartu Kredit e-statement from myBCA / KlikBCA"
                    : expectedBank === "Jago"
                    ? "Monthly statement from the Jago app"
                    : expectedBank === "SeaBank"
                      ? "Rekening Koran e-statement from the SeaBank app"
                      : expectedBank === "Blu"
                        ? "bluAccount e-statement from the blu app"
                        : "Supported: Jago · BCA · SeaBank · blu e-statements"}
              </p>
            </div>
          </button>
          <p className="flex items-start gap-2 text-xs text-gray-500">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            The PDF is read on this device only. It is never uploaded. Only the transactions you confirm are saved.
          </p>
          {error && <ErrorBox>{error}</ErrorBox>}
        </div>
      )}

      {/* Step: password */}
      {step === "password" && (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => { e.preventDefault(); if (file && password) read(file, password); }}
        >
          <div className="flex items-start gap-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-800/60">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" />
            <p className="text-sm text-gray-600 dark:text-gray-300">
              <strong className="font-semibold text-gray-900 dark:text-white">{file?.name}</strong> is password protected. The password is only used to open the file here and is not stored.
            </p>
          </div>
          <div>
            <label htmlFor="pdf-password" className="mb-1.5 block text-xs font-medium text-gray-500">PDF password</label>
            <input
              id="pdf-password"
              type="password"
              autoComplete="off"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 w-full rounded-lg border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-gray-800 dark:bg-gray-900 dark:text-white"
            />
            {passwordError && <p className="mt-1 text-xs text-rose-500">{passwordError}</p>}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={reset} className="h-10 rounded-lg border border-gray-200 px-4 text-sm font-semibold text-gray-700 dark:border-gray-800 dark:text-gray-200">
              Choose another file
            </button>
            <button type="submit" disabled={!password} className="h-10 rounded-lg bg-primary-500 px-4 text-sm font-semibold text-white disabled:opacity-40">
              Open PDF
            </button>
          </div>
        </form>
      )}

      {/* Step: reading */}
      {step === "reading" && (
        <div className="flex h-48 flex-col items-center justify-center gap-3 text-sm text-gray-500">
          <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
          Reading {file?.name}…
        </div>
      )}

      {/* Step: preview */}
      {(step === "preview" || step === "importing") && statement && (
        <div className="flex flex-col gap-4">
          {/* Statement summary */}
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-lg border border-gray-100 p-4 dark:border-gray-800">
            <BankLogo name={bank} size={36} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">{bank} · {monthLabel}</p>
              <p className="truncate text-xs text-gray-500">{file?.name}</p>
            </div>
            <Figure label={isCardStatement(bank) ? "Previous bill" : "Opening"} value={rp(statement.openingBalance)} />
            <Figure label={isCardStatement(bank) ? "New bill" : "Closing"} value={rp(statement.closingBalance)} />
            <Figure label="To import" value={`− ${rp(totals.out)}`} sub={totals.in > 0 ? `+ ${rp(totals.in)}` : undefined} />
            <button type="button" onClick={reset} disabled={step === "importing"} className="h-9 rounded-lg px-3 text-sm font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-800">
              Replace file
            </button>
          </div>

          {/* Checks */}
          {failedChecks.length === 0 ? (
            <div className="flex items-start gap-2.5 rounded-md bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {statement.bank !== "Jago"
                  ? "Every balance on the statement matches the transactions read. Nothing was missed."
                  : `All ${statement.pockets.length} pockets add up to the statement's closing balances. Nothing was missed.`}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-2 rounded-md bg-amber-50 px-3.5 py-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Some balances don't add up, so a few rows may not have been read. Check against the PDF before importing.</span>
              </div>
              <ul className="ml-6 list-disc text-xs">
                {failedChecks.map((c) => (
                  <li key={c.label}>{c.label}{c.detail ? `: ${c.detail}` : ""}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(JSON.stringify(statement.debug, null, 2)); toast.success("Debug info copied", "Contains structure only, no amounts, names or notes."); }}
                className="ml-6 flex items-center gap-1.5 self-start text-xs font-semibold underline"
              >
                <Copy className="h-3.5 w-3.5" /> Copy debug info
              </button>
            </div>
          )}

          {/* Duplicates */}
          {exactCount > 0 && (
            <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900 dark:border-sky-800 dark:bg-sky-900/20 dark:text-sky-200">
              <History className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
              <div>
                <p className="font-semibold">
                  {allImported
                    ? "This statement has already been imported"
                    : `${exactCount} of ${plural(drafts.length, "transaction")} were already imported`}
                </p>
                <p className="mt-0.5 text-sky-800/80 dark:text-sky-200/80">
                  {allImported
                    ? "Every transaction in this file is already in your records. Check any row below to update its category or details instead of creating a duplicate."
                    : "They're unchecked and pre-filled with your saved details. Check any row to update it instead of creating a duplicate."}
                </p>
              </div>
            </div>
          )}
          {possibleCount > 0 && (
            <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-semibold">
                  {possibleCount} {possibleCount === 1 ? "transaction looks" : "transactions look"} like one you entered manually
                </p>
                <p className="mt-0.5 text-amber-800/80 dark:text-amber-200/80">
                  Same date, amount and bank. Left unchecked. Check it if it's actually a different transaction.
                </p>
              </div>
            </div>
          )}

          {transferCount > 0 && (
            <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="font-semibold">
                  {plural(transferCount, "transfer")} between your own accounts already recorded
                </p>
                <p className="mt-0.5 text-emerald-800/80 dark:text-emerald-200/80">
                  Already in your records as an Account Transfer into {statement.bank} (same amount, same or previous day). It can't be selected, so it isn't counted twice.
                </p>
              </div>
            </div>
          )}

          {/* Rows */}
          {drafts.length === 0 ? (
            <div className="rounded-lg border border-gray-100 dark:border-gray-800">
              <EmptyState
                size="sm"
                illustration="search"
                title="No spending or income found"
                description={bank !== "Jago" ? "This statement only has transfers between your own accounts and pockets." : "This statement only has movements between your own pockets."}
              />
            </div>
          ) : (
            <div className="border border-gray-100 dark:border-gray-800 rounded-lg overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/30">
                <Checkbox
                  id="select-all-import"
                  checked={allSelected}
                  disabled={step === "importing"}
                  onChange={toggleSelectAll}
                  label={allSelected ? "Select none" : "Select all"}
                  ariaLabel={allSelected ? "Select none" : "Select all"}
                />
                <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">
                  {included.length} of {drafts.length} selected
                </span>
              </div>
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {drafts.map((d) => (
                  <DraftRow
                    key={d.key}
                    d={d}
                    config={config}
                    transferTarget={d.category === OWN_TRANSFER ? otherBank(d) : undefined}
                    onChange={(p) => update(d.key, p)}
                    disabled={step === "importing"}
                    status={rowStatus[d.key]}
                  />
                ))}
              </ul>
            </div>
          )}

          {/* Card credits: payments are recorded from the bank side, so they're never imported here */}
          {cardCredits.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg bg-gray-50 px-4 py-3 text-xs text-gray-600 dark:bg-gray-800/60 dark:text-gray-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
              <span>
                <strong className="font-semibold text-gray-900 dark:text-white">
                  {plural(cardCredits.length, "payment or refund")} ({rp(cardCreditTotal)})
                </strong>{" "}
                {cardCredits.length === 1 ? "was" : "were"} left out. Record the bill payment from your bank
                statement (Bayar Kartu Kredit), so it isn't counted as spending twice. A refund can be added by hand.
              </span>
            </div>
          )}

          {/* Internal moves: imported as Account Transfer, so they balance the account but aren't counted */}
          {internalRows.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg bg-gray-50 px-4 py-3 text-xs text-gray-600 dark:bg-gray-800/60 dark:text-gray-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
              <span>
                <strong className="font-semibold text-gray-900 dark:text-white">
                  {bank === "Jago"
                    ? plural(internalRows.length, "pocket movement")
                    : `${plural(internalRows.length, "transfer")} between your own accounts and pockets`}
                </strong>{" "}
                {internalRows.length === 1 ? "is" : "are"} imported as Account Transfer. They keep the account balance right but
                aren't counted as income or spending.
              </span>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};

const Figure = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="flex flex-col">
    <span className="text-xs text-gray-500">{label}</span>
    <span className="text-sm font-semibold text-gray-900 dark:text-white">{value}</span>
    {sub && <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{sub}</span>}
  </div>
);

const ErrorBox = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-start gap-2.5 rounded-md bg-rose-50 px-3.5 py-3 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-300">
    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
    <span>{children}</span>
  </div>
);

const DraftRow = ({
  d,
  config,
  transferTarget,
  onChange,
  disabled,
  status,
}: {
  d: Draft;
  config: ReturnType<typeof useSimpleModeConfig>["config"];
  transferTarget?: string;
  onChange: (p: Partial<Draft>) => void;
  disabled: boolean;
  /** Import progress for this row; undefined when no import has run for it. */
  status?: RowImportStatus;
}) => {
  const catMap = (d.type === "income" ? config?.incomeCategories : config?.categories) ?? {};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- catMap is derived from config + type
  const subOptions = useMemo(() => subCategoryOptions(catMap, d.type), [config, d.type]);
  const needsCategory = d.include && (!d.category || !d.subCategory);

  return (
    <li className={`flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center ${d.duplicate === "exact" && !d.include ? "bg-sky-50/60 dark:bg-sky-900/10" : !d.include ? "bg-gray-50/70 opacity-60 dark:bg-gray-800/30" : needsCategory ? "bg-amber-50/50 dark:bg-amber-900/10" : ""}`}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Checkbox
          checked={d.include}
          disabled={disabled || isLocked(d)}
          onChange={(checked) => onChange({ include: checked })}
          ariaLabel={`Include ${d.description}`}
          className="shrink-0"
        />
        <CategoryIllustration category={d.category || undefined} type={d.type} size={36} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white">
            <span className="truncate">{d.description}</span>
            {d.duplicate === "exact" && (
              <StatusBadge size="sm" tone="info">
                <History className="h-3 w-3" />
                {d.include ? "Will update" : "Already imported"}
              </StatusBadge>
            )}
            {d.duplicate === "possible" && <StatusBadge size="sm" tone="warning">Possible duplicate</StatusBadge>}
            {d.duplicate === "transfer" && <StatusBadge size="sm" tone="success">Own transfer recorded</StatusBadge>}
            {d.otherLegRecorded && <StatusBadge size="sm" tone="info">Other side recorded</StatusBadge>}
          </p>
          <p className="truncate text-xs text-gray-500">
            {format(parseISO(d.row.date), "EEE, d MMM")}
            {d.row.time ? ` ${d.row.time}` : ""} · {d.row.pocket} · {d.row.type}
            {d.row.counterparty && d.row.counterparty !== d.description ? ` · ${d.row.counterparty}` : ""}
            {transferTarget && (
              <span className="text-primary-600 dark:text-primary-400">
                {" "}
                · {d.type === "income" ? `from ${transferTarget}` : `to ${transferTarget}`}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="md:w-[320px]">
        {/* One searchable picker: type a sub category ("kopi") or a category ("food"), sets both. */}
        <Select
          size="sm"
          aria-label="Category and sub category"
          value={subCategoryValue(d.category, d.subCategory)}
          onChange={(v) => {
            const pair = parseSubCategoryValue(v);
            if (pair) onChange(pair);
          }}
          options={subOptions}
          searchable
          placeholder={d.category ? `${d.category}: pick a sub category` : "Search sub category"}
          triggerIcon={<Search className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />}
          disabled={disabled || !d.include}
        />
      </div>

      <div className="flex items-center justify-end gap-3 md:w-40 md:shrink-0">
        <span className={`text-right text-sm font-semibold ${d.type === "income" ? "text-emerald-600 dark:text-emerald-400" : "text-gray-900 dark:text-white"}`}>
          {d.type === "income" ? "+ " : "− "}
          {rp(d.row.amount)}
        </span>
        {status && <ImportRowStatus status={status} />}
      </div>
    </li>
  );
};


