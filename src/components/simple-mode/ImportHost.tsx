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
  const closeImport = useUIStore((s) => s.closeImport);
  const [isStatementOpen, setIsStatementOpen] = useState(false);
  const [statementBank, setStatementBank] = useState<StatementBank | undefined>(undefined);
  const [isBulkOpen, setIsBulkOpen] = useState(false);

  return (
    <>
      <ImportChooserModal
        isOpen={isChooserOpen}
        onClose={closeImport}
        onPickStatement={(bank) => {
          setStatementBank(bank);
          setIsStatementOpen(true);
        }}
        onPickExcel={() => setIsBulkOpen(true)}
      />
      <StatementImportModal isOpen={isStatementOpen} bank={statementBank} onClose={() => setIsStatementOpen(false)} />
      <BulkUploadModal isOpen={isBulkOpen} onClose={() => setIsBulkOpen(false)} />
    </>
  );
};
