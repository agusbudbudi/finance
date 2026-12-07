import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExpenseOverview } from "../components/simple-mode/ExpenseOverview";
import { TransactionList } from "../components/simple-mode/TransactionList";
import { TransactionModal } from "../components/simple-mode/TransactionModal";
import { SimpleTransaction } from "../types/simpleTransaction";
import { useUIStore } from "../stores/useUIStore";

export const SimpleModePage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const selectedMonth = useUIStore((s) => s.simpleMonth);
  const setSelectedMonth = useUIStore((s) => s.setSimpleMonth);
  const openImport = useUIStore((s) => s.openImport);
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
        onBulkUploadClick={() => openImport()}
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

    </div>
  );
};
