import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExpenseOverview } from "../components/simple-mode/ExpenseOverview";
import { TransactionList } from "../components/simple-mode/TransactionList";
import { TransactionModal } from "../components/simple-mode/TransactionModal";
import { BulkUploadModal } from "../components/simple-mode/BulkUploadModal";
import { ImportChooserModal } from "../components/simple-mode/ImportChooserModal";
import { StatementImportModal } from "../components/simple-mode/StatementImportModal";
import type { StatementBank } from "../services/import/statementTypes";
import { SimpleTransaction } from "../types/simpleTransaction";
import { useUIStore } from "../stores/useUIStore";

export const SimpleModePage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isChooserOpen, setIsChooserOpen] = useState(false);
  const [isStatementOpen, setIsStatementOpen] = useState(false);
  const [statementBank, setStatementBank] = useState<StatementBank | undefined>(undefined);
  const selectedMonth = useUIStore((s) => s.simpleMonth);
  const setSelectedMonth = useUIStore((s) => s.setSimpleMonth);
  const [searchParams] = useSearchParams();
  const urlMonth = searchParams.get("month");

  useEffect(() => {
    if (urlMonth && /^\d{4}-\d{2}$/.test(urlMonth)) {
      setSelectedMonth(urlMonth);
    }
  }, [urlMonth, setSelectedMonth]);
  const [editingTx, setEditingTx] = useState<SimpleTransaction | null>(null);
  const [drawerMode, setDrawerMode] = useState<"view" | "edit">("edit");

  const handleAddClick = () => {
    setDrawerMode("edit");
    setEditingTx(null);
    setIsModalOpen(true);
  };

  const handleViewClick = (tx: SimpleTransaction) => {
    setDrawerMode("view");
    setEditingTx(tx);
    setIsModalOpen(true);
  };

  const handleEditClick = (tx: SimpleTransaction) => {
    setDrawerMode("edit");
    setEditingTx(tx);
    setIsModalOpen(true);
  };

  return (
    <div className="flex w-full items-start">
      <div className="min-w-0 flex-1 space-y-5 pb-28 md:pb-0 @container">
      <ExpenseOverview
        month={selectedMonth}
        onMonthChange={setSelectedMonth}
        onAddClick={handleAddClick}
        onBulkUploadClick={() => setIsChooserOpen(true)}
      />

      <TransactionList type="expense" month={selectedMonth} onEditClick={handleEditClick} onViewClick={handleViewClick} />
      </div>

      <TransactionModal 
        isOpen={isModalOpen} 
        onClose={() => {
          setIsModalOpen(false);
          setEditingTx(null);
        }} 
        type="expense"
        initialData={editingTx}
        asDrawer
        mode={drawerMode}
      />

      <ImportChooserModal
        isOpen={isChooserOpen}
        onClose={() => setIsChooserOpen(false)}
        onPickStatement={(bank) => {
          setStatementBank(bank);
          setIsStatementOpen(true);
        }}
        onPickExcel={() => setIsBulkModalOpen(true)}
      />
      <StatementImportModal isOpen={isStatementOpen} bank={statementBank} onClose={() => setIsStatementOpen(false)} />
      <BulkUploadModal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
      />
    </div>
  );
};
