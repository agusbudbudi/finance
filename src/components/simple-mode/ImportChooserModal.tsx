import { ReactNode } from "react";
import { ChevronRight, FileSpreadsheet } from "lucide-react";
import { Modal } from "../common/Modal";
import { BankLogo } from "../common/BankLogo";
import type { StatementBank } from "../../services/import/statementTypes";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onPickStatement: (bank: StatementBank) => void;
  onPickExcel?: () => void;
}

const BANKS: { bank: StatementBank; title: string; desc: string }[] = [
  { bank: "Jago", title: "Jago e-statement", desc: "Monthly statement PDF from the Jago app. All pockets in one file." },
  { bank: "BCA", title: "BCA e-statement", desc: "Rekening Tahapan e-statement PDF from myBCA / KlikBCA." },
  { bank: "BCA Card", title: "BCA credit card statement", desc: "Rekening Kartu Kredit PDF from myBCA / KlikBCA. Charges are filed under your card." },
  { bank: "Blu", title: "blu e-statement", desc: "bluAccount e-statement PDF from the blu by BCA Digital app." },
  { bank: "SeaBank", title: "SeaBank e-statement", desc: "Rekening Koran PDF from the SeaBank app. Daily interest merged per month." },
];

/** First step of "Import": a bank e-statement (recommended) or the Excel template. */
export const ImportChooserModal = ({ isOpen, onClose, onPickStatement, onPickExcel }: Props) => {
  const option = (icon: ReactNode, title: ReactNode, desc: string, onClick: () => void) => (
    <button
      type="button"
      onClick={() => {
        onClose();
        onClick();
      }}
      className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-4 text-left transition-colors hover:border-primary-300 hover:bg-primary-50/40 dark:border-gray-800 dark:hover:border-primary-800 dark:hover:bg-primary-900/10"
    >
      {icon}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900 dark:text-white">{title}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{desc}</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
    </button>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Import transactions">
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Bank e-statement (PDF)</h3>
            <span className="rounded bg-primary-50 px-1.5 py-0.5 text-[11px] font-semibold text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
              Recommended
            </span>
          </div>
          {BANKS.map((b) => (
            <div key={b.bank}>
              {option(<BankLogo name={b.bank} size={40} />, b.title, b.desc, () => onPickStatement(b.bank))}
            </div>
          ))}
          <p className="text-xs text-gray-400">
            Reads every transaction for the month and checks it against the statement balance.
          </p>
        </section>

        {onPickExcel && (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Other banks or cash</h3>
            {option(
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                <FileSpreadsheet className="h-5 w-5" />
              </div>,
              "Excel template",
              "Fill in the template and upload it.",
              onPickExcel,
            )}
          </section>
        )}
      </div>
    </Modal>
  );
};
