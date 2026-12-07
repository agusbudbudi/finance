import { useState } from "react";
import { useUIStore } from "../../stores/useUIStore";
import type { StatementBank } from "../../services/import/statementTypes";
import { ImportChooserModal } from "./ImportChooserModal";
import { StatementImportModal } from "./StatementImportModal";
import { BulkUploadModal } from "./BulkUploadModal";

/**
 * App-wide import flow (chooser → bank statement or Excel), opened from the sidebar
 * or any page via `useUIStore().openImport()`.
 */
export const ImportHost = () => {
  const isChooserOpen = useUIStore((s) => s.isImportOpen);
  const importBank = useUIStore((s) => s.importBank);
  const closeImport = useUIStore((s) => s.closeImport);
  const [isChosenStatementOpen, setIsStatementOpen] = useState(false);
  // A page can open one bank's statement directly; otherwise it opens from the chooser.
  const isDirectOpen = isChooserOpen && !!importBank;
  const isStatementOpen = isChosenStatementOpen || isDirectOpen;
  const [statementBank, setStatementBank] = useState<StatementBank | undefined>(undefined);
  const [isBulkOpen, setIsBulkOpen] = useState(false);

  return (
    <>
      <ImportChooserModal
        isOpen={isChooserOpen && !importBank}
        onClose={closeImport}
        onPickStatement={(bank) => {
          setStatementBank(bank);
          setIsStatementOpen(true);
        }}
        onPickExcel={() => setIsBulkOpen(true)}
      />
      <StatementImportModal
        isOpen={isStatementOpen}
        bank={importBank ?? statementBank}
        onClose={() => {
          setIsStatementOpen(false);
          if (isDirectOpen) closeImport();
        }}
      />
      <BulkUploadModal isOpen={isBulkOpen} onClose={() => setIsBulkOpen(false)} />
    </>
  );
};
