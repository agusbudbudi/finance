import { ChevronRight, FileSpreadsheet, FileText } from "lucide-react";
import { Modal } from "../common/Modal";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onPickStatement: () => void;
  onPickExcel?: () => void;
}

/** First step of "Import": bank e-statement (recommended) or the Excel template. */
export const ImportChooserModal = ({ isOpen, onClose, onPickStatement, onPickExcel }: Props) => {
  const option = (
    icon: React.ReactNode,
    title: React.ReactNode,
    desc: string,
    onClick: () => void,
  ) => (
    <button
      type="button"
      onClick={() => {
        onClose();
        onClick();
      }}
      className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-4 text-left transition-colors hover:border-primary-300 hover:bg-primary-50/40 dark:border-gray-800 dark:hover:border-primary-800 dark:hover:bg-primary-900/10"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-500 dark:bg-primary-900/30">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900 dark:text-white">{title}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{desc}</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
    </button>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Import transactions">
      <div className="flex flex-col gap-3">
        {option(
          <FileText className="h-5 w-5" />,
          <span className="flex items-center gap-2">
            Bank e-statement (PDF)
            <span className="rounded bg-primary-50 px-1.5 py-0.5 text-[11px] font-semibold text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
              Recommended
            </span>
          </span>,
          "Reads all spending and income for the month, checks it against the statement balance. Supported: Jago.",
          onPickStatement,
        )}
        {onPickExcel &&
          option(
            <FileSpreadsheet className="h-5 w-5" />,
            "Excel template",
            "For other banks or cash — fill in the template and upload it.",
            onPickExcel,
          )}
      </div>
    </Modal>
  );
};
