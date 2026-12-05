import React, { useState, useRef } from "react";
import { 
  FileSpreadsheet, 
  Upload, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  ChevronRight,
  Info,
  Loader2
} from "lucide-react";
import { Modal } from "../common/Modal";
import { ExcelImportService, ImportResult, SheetPreview } from "../../services/import/excelImportService";
import { ExcelTemplateService } from "../../services/export/excelTemplateService";
import { FileText } from "lucide-react";
import { buttonClass } from "../common/Button";
import { StatusBadge } from "../common/StatusBadge";
import { SegmentedControl } from "../common/SegmentedControl";

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({ 
  isOpen, 
  onClose,
  onSuccess 
}) => {
  const [step, setStep] = useState<"upload" | "processing" | "preview" | "results">("upload");
  const [results, setResults] = useState<ImportResult | null>(null);
  const [previews, setPreviews] = useState<SheetPreview[] | null>(null);
  const [parsedData, setParsedData] = useState<Record<string, any> | null>(null);
  const [activeTab, setActiveTab] = useState<string>("Liquid Assets");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [progressCount, setProgressCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setStep("processing");
    try {
      const { data, results: importResults, previews: importPreviews } = await ExcelImportService.parseExcel(file);
      setParsedData(data);
      setResults(importResults);
      setPreviews(importPreviews);
      if (importPreviews && importPreviews.length > 0) {
        setActiveTab(importPreviews[0].sheetName);
      }
      setStep("preview");
    } catch (err) {
      console.error("Import failed:", err);
      setError("Failed to process Excel file. Please ensure you are using the correct template.");
      setStep("upload");
    }
  };

  const handleConfirmImport = async () => {
    if (!parsedData) return;
    setIsSaving(true);
    setProgressCount(0);
    try {
      await ExcelImportService.importData(parsedData, (count) => {
        setProgressCount(count);
      });
      setStep("results");
    } catch (err) {
      console.error("Save failed:", err);
      setError("Failed to save imported data.");
    } finally {
      setIsSaving(false);
    }
  };

  const reset = () => {
    setStep("upload");
    setResults(null);
    setPreviews(null);
    setParsedData(null);
    setError(null);
    setIsSaving(false);
    setProgressCount(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const renderUpload = () => (
    <div className="space-y-5">
      <div 
        onClick={() => fileInputRef.current?.click()}
        className="group flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-gray-200 p-8 transition-colors hover:border-primary-300 hover:bg-primary-50/40 dark:border-gray-800 dark:hover:border-primary-800 dark:hover:bg-primary-900/10"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-50 text-primary-500 dark:bg-primary-900/30">
          <Upload className="h-6 w-6" />
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold text-gray-900 dark:text-white">Click to upload Excel</p>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">.xlsx or .xls, using the template layout</p>
        </div>
        <input 
          type="file" 
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept=".xlsx, .xls"
          className="hidden"
        />
      </div>

      <div className="flex flex-col gap-4">
        <button
          onClick={() => ExcelTemplateService.downloadTemplate()}
          type="button"
          className={buttonClass("secondary", "lg", "w-full")}
        >
          <FileText className="w-4 h-4 text-primary-500" />
          Download Excel Template
        </button>

        <div className="flex gap-2.5 rounded-md bg-gray-50 px-3.5 py-3 dark:bg-gray-800/60">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
          <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-300">
            Make sure your Excel file follows the template structure for best results. Data with missing required fields will be skipped.
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700 dark:border-rose-900/40 dark:bg-rose-950 dark:text-rose-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}
    </div>
  );

  const renderProcessing = () => (
    <div className="py-12 flex flex-col items-center justify-center gap-6">
      <div className="relative">
        <div className="h-14 w-14 animate-spin rounded-full border-4 border-primary-500/20 border-t-primary-500"></div>
        <FileSpreadsheet className="w-5 h-5 text-primary-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
      </div>
      <div className="text-center">
        <p className="text-base font-semibold text-gray-900 dark:text-white">
          {isSaving ? `Saving records (${progressCount})…` : "Processing data…"}
        </p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {isSaving 
            ? "Writing data to secure cloud storage" 
            : "Validating and mapping your financial records"}
        </p>
      </div>
    </div>
  );

  const renderPreview = () => {
    if (!previews || previews.length === 0) return null;

    const activeSheet = previews.find(p => p.sheetName === activeTab);

    return (
      <div className="space-y-4 flex flex-col h-[60vh]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">Data preview</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">Review the parsed rows. Only valid rows are imported.</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge tone="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>Valid {results?.totalSuccess || 0}</StatusBadge>
            <StatusBadge tone="danger" icon={<AlertTriangle className="h-3.5 w-3.5" />}>Invalid {results?.totalFailed || 0}</StatusBadge>
          </div>
        </div>

        {/* Tabs */}
        <SegmentedControl
          mode="tabs"
          aria-label="Sheets"
          className="shrink-0"
          value={activeTab}
          onChange={setActiveTab}
          options={previews.map((sheet) => ({ value: sheet.sheetName, label: `${sheet.sheetName} (${sheet.rows.length})` }))}
        />

        {/* Table Area */}
        <div className="flex-1 overflow-auto rounded-lg border border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900">
          {activeSheet && activeSheet.rows.length > 0 ? (
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="sticky top-0 z-10 bg-gray-50 text-xs font-medium text-gray-500 dark:bg-gray-950 dark:text-gray-400">
                <tr>
                  <th className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 w-24">Status</th>
                  {Object.keys(activeSheet.rows[0].originalData).map((key) => (
                    <th key={key} className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
                      {key}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800/50">
                {activeSheet.rows.map((row, idx) => (
                  <tr key={idx} className={`hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${!row.isValid ? "bg-red-50/30 dark:bg-red-900/10" : ""}`}>
                    <td className="px-4 py-3">
                      {row.isValid ? (
                        <StatusBadge tone="success" icon={<CheckCircle2 className="h-3 w-3" />}>Valid</StatusBadge>
                      ) : (
                        <div className="flex flex-col gap-1">
                          <StatusBadge tone="danger" icon={<AlertTriangle className="h-3 w-3" />} className="w-fit">Invalid</StatusBadge>
                          {row.error && <span className="mt-1 max-w-[180px] whitespace-normal text-xs leading-tight text-rose-600 dark:text-rose-400">{row.error}</span>}
                        </div>
                      )}
                    </td>
                    {Object.keys(activeSheet.rows[0].originalData).map((key) => (
                      <td key={key} className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        {row.originalData[key] !== undefined && row.originalData[key] !== null 
                          ? String(row.originalData[key]) 
                          : <span className="text-gray-300 dark:text-gray-700">-</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
             <div className="h-full flex items-center justify-center text-gray-400 font-medium">
               No data found in this sheet.
             </div>
          )}
        </div>

        <div className="pt-4 flex gap-4 border-t border-gray-100 dark:border-gray-800 shrink-0">
          <button
            onClick={reset}
            className={buttonClass("secondary", "lg", "flex-1")}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmImport}
            className={buttonClass("primary", "lg", "flex-1")}
            disabled={results?.totalSuccess === 0 || isSaving}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {`Processing(${progressCount})..`}
              </>
            ) : (
              `Confirm Import (${results?.totalSuccess} rows)`
            )}
          </button>
        </div>
      </div>
    );
  };

  const renderResults = () => {
    if (!results) return null;

    const sections = [
      { label: "Liquid Assets", data: results.accounts },
      { label: "Credit Cards", data: results.creditCards },
      { label: "Income Streams", data: results.freelanceIncome },
      { label: "Expenses", data: results.expenses },
      { label: "Budget Strategy", data: results.monthlyBudgets },
      { label: "Automated Bills", data: results.recurring_tx },
    ];


    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-lg border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40">
          <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${
            results.totalFailed === 0 ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30" : "bg-amber-50 text-amber-600 dark:bg-amber-900/30"
          }`}>
            {results.totalFailed === 0 ? <CheckCircle2 /> : <AlertTriangle />}
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Import status</p>
            <p className="text-base font-semibold text-gray-900 dark:text-white">
              {results.totalSuccess} imported · {results.totalFailed} skipped
            </p>
          </div>
        </div>

        <div className="divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
          {sections.map((section) => (
            <div key={section.label} className="flex items-center justify-between px-4 py-3 text-sm">
              <span className="text-gray-700 dark:text-gray-300">{section.label}</span>
              <div className="flex gap-4">
                <div className="flex items-center gap-1.5">
                  <div className="h-2 w-2 rounded-full bg-emerald-500"></div>
                  <span className="font-semibold text-gray-900 tabular-nums dark:text-white">{section.data.success}</span>
                </div>
                {section.data.failed > 0 && (
                  <div className="flex items-center gap-1.5">
                    <div className="h-2 w-2 rounded-full bg-rose-500"></div>
                    <span className="font-semibold text-gray-900 tabular-nums dark:text-white">{section.data.failed}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={() => {
            onSuccess();
            onClose();
          }}
          type="button"
          className={buttonClass("primary", "lg", "w-full")}
        >
          Finish & reload
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={step !== "processing" ? onClose : () => {}}
      title="Import from Excel"
      maxW={step === "preview" ? "max-w-6xl" : "max-w-md"}
    >
      <div className="p-1">
        {step === "upload" && renderUpload()}
        {step === "processing" && renderProcessing()}
        {step === "preview" && renderPreview()}
        {step === "results" && renderResults()}
      </div>
    </Modal>
  );
};
