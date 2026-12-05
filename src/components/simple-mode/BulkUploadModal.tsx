import React, { useMemo, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, Download, FileSpreadsheet, Loader2, Trash2, Upload, X } from "lucide-react";
import * as XLSX from "xlsx";
import { useSimpleTransactionStore } from "../../stores/useSimpleTransactionStore";
import { SimpleTransaction } from "../../types/simpleTransaction";
import { format, isValid, parse } from "date-fns";
import { Modal } from "../common/Modal";
import { toast } from "../common/Toast";
import { plural } from "../../utils/plural";
import { ImportRowStatus, type RowImportStatus } from "./ImportRowStatus";
import { useCreditCardStore } from "../../stores/useCreditCardStore";
import { CreditCard } from "../../types/creditCard";
import { resolveCard } from "../../utils/creditCard";

interface BulkUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const COLUMNS = ["Date", "From", "To", "Amount", "Category", "Sub category", "Description", "Credit card (Yes/No)"];
const rp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

/** Excel stores dates as serial numbers; strings are parsed as-is. */
const parseDate = (v: unknown): string => {
  if (v === undefined || v === null || v === "") return format(new Date(), "yyyy-MM-dd");
  if (typeof v === "number") {
    const d = XLSX.SSF.parse_date_code(v);
    if (d) return `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
  }
  const str = String(v).trim();
  // Indonesian style day-first dates: 29/09/2026, 29-09-2026, 29.09.2026
  const dmy = str.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) {
    const d = parse(`${dmy[1]}/${dmy[2]}/${dmy[3]}`, "d/M/yyyy", new Date());
    return isValid(d) ? format(d, "yyyy-MM-dd") : "";
  }
  const d = new Date(str);
  return isValid(d) ? format(d, "yyyy-MM-dd") : "";
};

/** What's wrong with a row, as short phrases ("no date", "unknown card"). */
const issuesOf = (tx: SimpleTransaction, cards: CreditCard[]) => {
  const out: string[] = [];
  if (!tx.date) out.push("no date");
  if (!(tx.amount > 0)) out.push("no amount");
  if (!(tx.fromCC ? tx.creditCardName : tx.fromBank)) out.push("no source");
  // A card name that matches none of the set-up cards would land on no card at all.
  else if (tx.fromCC && cards.length > 0 && !resolveCard(cards, tx.creditCardName)) out.push("unknown card");
  if (!tx.category) out.push("no category");
  if (!tx.subCategory) out.push("no sub category");
  return out;
};

export const BulkUploadModal: React.FC<BulkUploadModalProps> = ({ isOpen, onClose }) => {
  const [data, setData] = useState<SimpleTransaction[]>([]);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  // Progress per row id while importing (and after a failed run, until the next one).
  const [rowStatus, setRowStatus] = useState<Record<string, RowImportStatus>>({});
  const [progressCount, setProgressCount] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { addTransaction } = useSimpleTransactionStore();
  const cards = useCreditCardStore((st) => st.cards);

  const summary = useMemo(() => {
    const total = data.reduce((s, t) => s + (t.amount || 0), 0);
    const cc = data.filter((t) => t.fromCC).length;
    const flagged = data.filter((t) => issuesOf(t, cards).length > 0).length;
    const unknownCard = data.filter((t) => issuesOf(t, cards).includes("unknown card")).length;
    return { total, cc, flagged, unknownCard };
  }, [data, cards]);

  const downloadTemplate = () => {
    const rows = [
      [
        "Date",
        "From Bank / Wallet",
        "To Bank (Optional Transfer)",
        "Amount (Rp)",
        "Category",
        "Sub Category",
        "Description",
        "Paid using Credit Card (Yes/No)",
      ],
      [format(new Date(), "yyyy-MM-dd"), "BCA", "Not a Transfer", 50000, "Food & Drink", "Dinner", "Sate Padang Pak Syukur", "No"],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, "Simple_Mode_Transaction_Template.xlsx");
  };

  const readFile = (file: File) => {
    if (!/\.xlsx?$/i.test(file.name)) {
      setError("Please choose an Excel file (.xlsx or .xls).");
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target?.result, { type: "binary" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rawData = XLSX.utils.sheet_to_json(ws, { header: 1 }) as unknown[][];
        const rows = rawData.slice(1); // row 1 = header

        const mapped: SimpleTransaction[] = rows.map((row) => {
          const fromBank = row[1] ? String(row[1]).trim() : "";
          const toBankRaw = row[2] ? String(row[2]).trim() : "";
          const toBank = toBankRaw === "" || toBankRaw.toLowerCase() === "not a transfer" ? undefined : toBankRaw;
          const paidUsingCC = row[7] ? String(row[7]).trim().toLowerCase() === "yes" : false;
          return {
            id: crypto.randomUUID(),
            type: "expense",
            date: parseDate(row[0]),
            fromBank: paidUsingCC ? "" : fromBank,
            toBank,
            amount: row[3] ? Number(row[3]) : 0,
            category: row[4] ? String(row[4]).trim() : "",
            subCategory: row[5] ? String(row[5]).trim() : "",
            description: row[6] ? String(row[6]).trim() : "",
            fromCC: paidUsingCC,
            creditCardName: paidUsingCC ? fromBank : undefined,
            createdAt: new Date().toISOString(),
          };
        });

        const kept = mapped.filter((d) => d.amount > 0 || d.description !== "");
        if (kept.length === 0) {
          setError("No transactions found in this file. Check that rows start on line 2.");
          return;
        }
        setData(kept);
        setFileName(file.name);
        setError(null);
      } catch (err) {
        console.error(err);
        setError("Failed to read this Excel file. Please make sure it follows the template.");
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readFile(file);
    e.target.value = ""; // allow picking the same file again
  };

  const handleImport = async () => {
    setIsProcessing(true);
    setProgressCount(0);
    // Rows without a readable date can't be shown in any month, so they are never saved.
    const importable = data.filter((tx) => tx.date);
    const skipped = data.length - importable.length;
    const saved = new Set<string>();
    let current: string | null = null;
    setRowStatus(Object.fromEntries(importable.map((tx) => [tx.id, "queued" as const])));
    const mark = (id: string, status: RowImportStatus) => setRowStatus((s) => ({ ...s, [id]: status }));
    try {
      for (const tx of importable) {
        current = tx.id;
        mark(tx.id, "saving");
        await addTransaction(tx);
        saved.add(tx.id);
        mark(tx.id, "done");
        current = null;
        setProgressCount(saved.size);
      }
      toast.success(
        `${plural(saved.size, "expense")} imported`,
        skipped > 0 ? `${skipped} rows without a valid date were skipped.` : undefined,
      );
      setData([]);
      setFileName("");
      setRowStatus({});
      onClose();
    } catch {
      if (current) mark(current, "error");
      // Drop the rows that were saved so retrying doesn't import them twice.
      setData((d) => d.filter((tx) => !saved.has(tx.id)));
      setError(`Import stopped after ${saved.size} rows. Those were saved and removed from the list — press Import to retry the rest.`);
    } finally {
      setIsProcessing(false);
    }
  };

  const clearAll = () => {
    setData([]);
    setRowStatus({});
    setFileName("");
    setError(null);
  };

  const pct = data.length ? Math.round((progressCount / data.length) * 100) : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={isProcessing ? () => {} : onClose}
      title="Import expenses"
      maxW="md:max-w-4xl"
      footer={
        <div className="flex flex-col gap-3">
          {isProcessing && (
            <div className="flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-xs text-gray-500">
                {progressCount} / {data.length}
              </span>
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isProcessing}
              className="h-11 rounded-lg border border-gray-200 px-5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={data.length === 0 || isProcessing}
              onClick={handleImport}
              className="flex h-11 items-center justify-center gap-2 rounded-lg bg-primary-500 px-5 text-sm font-semibold text-white hover:bg-primary-600 disabled:opacity-40"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Importing…
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  {data.length > 0 ? `Import ${plural(data.length, "expense")}` : "Import"}
                </>
              )}
            </button>
          </div>
        </div>
      }
    >
      <input type="file" accept=".xlsx,.xls" className="hidden" ref={fileInputRef} onChange={handleFileUpload} />

      <div className="flex flex-col gap-5">
        {data.length === 0 ? (
          <>
            {/* Drop zone */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) readFile(f);
              }}
              className={`flex h-56 w-full flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed transition-colors ${
                isDragging
                  ? "border-primary-500 bg-primary-50/60 dark:bg-primary-900/20"
                  : "border-gray-200 bg-gray-50/60 hover:border-primary-300 dark:border-gray-800 dark:bg-gray-900/40"
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-50 text-primary-500 dark:bg-primary-900/30">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  Drop your Excel file here, or <span className="text-primary-600 dark:text-primary-400">browse</span>
                </p>
                <p className="mt-1 text-xs text-gray-500">.xlsx or .xls · first row is the header</p>
              </div>
            </button>

            {/* Format help */}
            <div className="flex flex-col gap-3 rounded-lg border border-gray-100 p-4 dark:border-gray-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-gray-900 dark:text-white">Column order</span>
                <button
                  type="button"
                  onClick={downloadTemplate}
                  className="flex h-9 items-center gap-2 rounded-lg border border-gray-200 px-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  <Download className="h-4 w-4" />
                  Download template
                </button>
              </div>
              <ol className="flex flex-wrap gap-1.5">
                {COLUMNS.map((c, i) => (
                  <li
                    key={c}
                    className="flex items-center gap-1.5 rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                  >
                    <span className="font-semibold text-gray-400">{i + 1}</span>
                    {c}
                  </li>
                ))}
              </ol>
              <p className="text-xs text-gray-500">
                Leave "To" empty or write "Not a Transfer" for normal spending. When Credit card is "Yes", the "From" column is the card name.
              </p>
            </div>
          </>
        ) : (
          <>
            {/* File summary */}
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-100 p-4 dark:border-gray-800">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-500 dark:bg-primary-900/30">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{fileName}</p>
                <p className="text-xs text-gray-500">
                  {plural(data.length, "transaction")} · {rp(summary.total)}
                  {summary.cc > 0 && ` · ${summary.cc} on credit card`}
                </p>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 rounded-lg px-3 text-sm font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  Replace file
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={clearAll}
                  className="flex h-9 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-gray-500 hover:text-rose-600 disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                  Clear all
                </button>
              </div>
            </div>

            {summary.flagged > 0 && (
              <div className="flex items-start gap-2.5 rounded-md bg-amber-50 px-3.5 py-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {summary.flagged} {summary.flagged === 1 ? "row has" : "rows have"} missing data (highlighted). They will still be imported — remove them or fix them later with Edit. Rows without a valid date are skipped.
                  {summary.unknownCard > 0 && (
                    <>
                      {" "}
                      <strong className="font-semibold">
                        {plural(summary.unknownCard, "row")} {summary.unknownCard === 1 ? "names a card" : "name cards"} that isn't set up
                      </strong>{" "}
                      (cards: {cards.map((c) => c.cardName).join(", ")}). Those charges count as spending but won't reach any card — use one of
                      these names in the file, or add the card first.
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Preview */}
            <div className="overflow-x-auto rounded-lg border border-gray-100 dark:border-gray-800">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50/70 text-xs text-gray-500 dark:bg-gray-800/40 dark:text-gray-400">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium">From → To</th>
                    <th className="px-4 py-2.5 font-medium">Category</th>
                    <th className="px-4 py-2.5 font-medium">Description</th>
                    <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                    <th className="w-10 px-2 py-2.5"><span className="sr-only">{isProcessing ? "Status" : "Remove"}</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {data.map((tx) => {
                    const issues = issuesOf(tx, cards);
                    const from = tx.fromCC ? tx.creditCardName : tx.fromBank;
                    return (
                      <tr key={tx.id} className={issues.length ? "bg-amber-50/50 dark:bg-amber-900/10" : ""}>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                          {tx.date ? format(new Date(tx.date), "d MMM yyyy") : <span className="text-amber-600">—</span>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className={tx.fromCC ? "font-medium text-purple-600 dark:text-purple-400" : "font-medium text-gray-900 dark:text-white"}>
                            {from || <span className="text-amber-600">—</span>}
                          </span>
                          {tx.fromCC && (
                            <span className="ml-1.5 rounded bg-purple-50 px-1.5 py-0.5 text-[11px] font-semibold text-purple-600 dark:bg-purple-900/30 dark:text-purple-300">
                              CC
                            </span>
                          )}
                          {tx.toBank && <span className="text-gray-400"> → <span className="text-emerald-600 dark:text-emerald-400">{tx.toBank}</span></span>}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-gray-900 dark:text-white">{tx.category || <span className="text-amber-600">—</span>}</p>
                          <p className="text-xs text-gray-500">{tx.subCategory || <span className="text-amber-600">missing sub category</span>}</p>
                        </td>
                        <td className="max-w-[200px] truncate px-4 py-3 text-gray-500">{tx.description || "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900 dark:text-white">
                          {tx.amount > 0 ? rp(tx.amount) : <span className="text-amber-600">Rp 0</span>}
                          {issues.length > 0 && (
                            <p className="text-[11px] font-normal text-amber-600" title={issues.join(", ")}>
                              {issues.join(", ")}
                            </p>
                          )}
                        </td>
                        <td className="px-2 py-3">
                          {rowStatus[tx.id] && (isProcessing || rowStatus[tx.id] === "error") ? (
                            <span className="flex h-8 w-8 items-center justify-center">
                              <ImportRowStatus status={rowStatus[tx.id]} />
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => setData((d) => d.filter((x) => x.id !== tx.id))}
                              aria-label="Remove row"
                              className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-rose-500 disabled:opacity-40 dark:hover:bg-gray-800"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {error && (
          <div className="flex items-start gap-2.5 rounded-md bg-rose-50 px-3.5 py-3 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </Modal>
  );
};
