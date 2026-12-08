import { useState } from "react";
import { useUIStore } from "../../stores/useUIStore";
import type { StatementBank } from "../../services/import/statementTypes";
import { ImportChooserModal } from "./ImportChooserModal";
import { StatementImportModal } from "./StatementImportModal";

/**
 * App-wide import flow (chooser → bank statement), opened from the sidebar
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

  return (
    <>
      <ImportChooserModal
        isOpen={isChooserOpen && !importBank}
        onClose={closeImport}
        onPickStatement={(bank) => {
          setStatementBank(bank);
          setIsStatementOpen(true);
        }}
      />
      <StatementImportModal
        isOpen={isStatementOpen}
        bank={importBank ?? statementBank}
        onClose={() => {
          setIsStatementOpen(false);
          if (isDirectOpen) closeImport();
        }}
      />
    </>
  );
};
