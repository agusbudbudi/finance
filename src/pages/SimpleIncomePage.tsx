import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { IncomeOverview } from "../components/simple-mode/IncomeOverview";
import { TransactionList } from "../components/simple-mode/TransactionList";
import { TransactionModal } from "../components/simple-mode/TransactionModal";
import { StatementImportModal } from "../components/simple-mode/StatementImportModal";
import { SimpleTransaction } from "../types/simpleTransaction";
import { useUIStore } from "../stores/useUIStore";

export const SimpleIncomePage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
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
  const [isStatementOpen, setIsStatementOpen] = useState(false);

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
        <IncomeOverview
          month={selectedMonth}
          onMonthChange={setSelectedMonth}
          onAddClick={handleAddClick}
          onImportClick={() => setIsStatementOpen(true)}
        />
        <TransactionList type="income" month={selectedMonth} onEditClick={handleEditClick} onViewClick={handleViewClick} />
      </div>

      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTx(null);
        }}
        type="income"
        initialData={editingTx}
        asDrawer
        mode={drawerMode}
      />
      <StatementImportModal isOpen={isStatementOpen} onClose={() => setIsStatementOpen(false)} />
    </div>
  );
};
