import { create } from "zustand";
import { SimpleTransaction, SimpleTransactionStore, SimpleTransactionFilters } from "../types/simpleTransaction";
import { StorageService } from "../services/storage/storageService";
import { useExpenseStore } from "./useExpenseStore";
import { useAccountsStore } from "./useAccountsStore";
import { useCreditCardStore } from "./useCreditCardStore";
import { useFreelanceStore } from "./useFreelanceStore";
import { Expense, ExpenseCategory } from "../types/expense";
import { resolveCard } from "../utils/creditCard";
import { isCardBillPayment } from "../utils/simpleFlows";

export const useSimpleTransactionStore = create<SimpleTransactionStore>((set, get) => ({
  transactions: StorageService.get<SimpleTransaction[]>("simpleTransactions") || [],

  addTransaction: async (tx: SimpleTransaction, opts?: { cardId?: string }) => {
    const updated = [tx, ...get().transactions];
    await StorageService.set("simpleTransactions", updated);
    set({ transactions: updated });

    const accountsStore = useAccountsStore.getState();

    if (tx.type === "expense") {
      // Link to Expense Store
      const expenseStore = useExpenseStore.getState();
      const ccStore = useCreditCardStore.getState();

      // Map SimpleTransaction to Expense
      const expense: Expense = {
        id: tx.id,
        date: tx.date,
        amount: tx.amount,
        category: tx.category as ExpenseCategory,
        accountId: "", // Will be set below
        accountType: tx.fromCC ? "credit_card" : "bank",
        note: `${tx.subCategory}: ${tx.description}`,
        createdAt: tx.createdAt,
      };

      if (tx.fromCC) {
        const card =
          (opts?.cardId && ccStore.cards.find((c) => c.id === opts.cardId)) || resolveCard(ccStore.cards, tx.creditCardName);
        expense.accountId = card ? card.id : (tx.creditCardName || "");
      } else {
        const account = accountsStore.accounts.find(a => a.bank === tx.fromBank || a.name === tx.fromBank);
        expense.accountId = account ? account.id : tx.fromBank;
      }

      await expenseStore.addExpense(expense);

      // Paying the card bill settles the statement it covers: on the card picked in "Card paid"
      // (or the only card), else on whichever card has a statement it covers.
      if (isCardBillPayment(tx)) {
        // A statement day may have passed since the app opened; bill it first so the payment can settle it.
        await useCreditCardStore.getState().autoCloseCycles();
        // "Card paid" (kept in creditCardName) first, then "To" or the description for older entries.
        const card = resolveCard(useCreditCardStore.getState().cards, tx.creditCardName || tx.toBank || tx.description);
        await useCreditCardStore.getState().applyBillPayment({ txId: tx.id, cardId: card?.id, date: tx.date, amount: tx.amount });
      }

      // If it's a transfer (toBank is set), we need to add balance to the destination
      if (tx.toBank && !tx.fromCC) {
        const destAccount = accountsStore.accounts.find(a => a.bank === tx.toBank || a.name === tx.toBank);
        if (destAccount) {
          await accountsStore.updateAccount(destAccount.id, {
            balance: destAccount.balance + tx.amount,
          });
        }
      }
    } else {
      // Logic for INCOME
      // Add balance to "toBank"
      const destAccount = accountsStore.accounts.find(a => a.bank === tx.toBank || a.name === tx.toBank);
      if (destAccount) {
        await accountsStore.updateAccount(destAccount.id, {
          balance: destAccount.balance + tx.amount,
        });
      }

      // Link to Freelance Store (Income Stream)
      const freelanceStore = useFreelanceStore.getState();
      await freelanceStore.addIncome({
        id: tx.id,
        date: tx.date,
        category: "Other", // Defaulting to "Other" for simple mode
        client: tx.category,
        project: tx.subCategory,
        amount: tx.amount,
        receivedAt: tx.createdAt,
        toAccount: tx.toBank || "",
        allocations: [],
        status: "pending",
      });
    }
  },

  renameCardInTransactions: async (cardId: string, oldName: string, newName: string) => {
    if (oldName === newName) return;
    const expenses = useExpenseStore.getState().expenses;
    const onCard = new Set(expenses.filter((e) => e.accountType === "credit_card" && e.accountId === cardId).map((e) => e.id));
    let changed = false;
    const updated = get().transactions.map((t) => {
      // Charges linked to this card, and bill payments that named it.
      const uses = (t.fromCC && onCard.has(t.id)) || (isCardBillPayment(t) && t.creditCardName === oldName);
      if (!uses || t.creditCardName === newName) return t;
      changed = true;
      return { ...t, creditCardName: newName };
    });
    if (!changed) return;
    await StorageService.set("simpleTransactions", updated);
    set({ transactions: updated });
  },

  updateTransaction: async (id: string, updates: Partial<SimpleTransaction>) => {
    const tx = get().transactions.find((t) => t.id === id);
    if (!tx) return;

    // Editing re-adds the charge to the current cycle. If it was already billed into a statement it
    // can't be taken off there, so the edit would charge it twice.
    if (tx.fromCC) {
      const expense = useExpenseStore.getState().expenses.find((e) => e.id === id);
      const card = expense && useCreditCardStore.getState().cards.find((c) => c.id === expense.accountId);
      if (card && !(card.currentMonth.transactions || []).some((t) => t.id === id)) {
        throw new Error("billed");
      }
    }

    // Same card name as before → stay on the card it was linked to, even if the name no longer
    // matches a card by itself (card renamed, or a config name like "BCA CC").
    const updatedTx = { ...tx, ...updates };
    const linkedCardId =
      tx.fromCC && updatedTx.fromCC && updatedTx.creditCardName === tx.creditCardName
        ? useExpenseStore.getState().expenses.find((e) => e.id === id)?.accountId
        : undefined;

    // Safely revert old balances by deleting
    await get().deleteTransaction(id);

    // Add transaction back (which applies new balances)
    await get().addTransaction(updatedTx, { cardId: linkedCardId });

    // Re-sort transactions by date descending to maintain order
    const sorted = [...get().transactions].sort((a, b) => {
      const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    await StorageService.set("simpleTransactions", sorted);
    set({ transactions: sorted });
  },

  deleteTransaction: async (id: string) => {
    const tx = get().transactions.find((t) => t.id === id);
    if (!tx) return;

    const updated = get().transactions.filter((t) => t.id !== id);
    await StorageService.set("simpleTransactions", updated);
    set({ transactions: updated });

    const accountsStore = useAccountsStore.getState();

    if (tx.type === "expense") {
      // Also delete from Expense Store to revert balances
      useExpenseStore.getState().deleteExpense(id);

      // A statement this payment settled goes back to unpaid (no-op for any other transaction).
      await useCreditCardStore.getState().revertBillPayment(id);
      
      // If it was a transfer, revert the destination balance too
      if (tx.toBank && !tx.fromCC) {
        const destAccount = accountsStore.accounts.find(a => a.bank === tx.toBank || a.name === tx.toBank);
        if (destAccount) {
          accountsStore.updateAccount(destAccount.id, {
            balance: destAccount.balance - tx.amount,
          });
        }
      }
    } else {
      // Revert Income
      const destAccount = accountsStore.accounts.find(a => a.bank === tx.toBank || a.name === tx.toBank);
      if (destAccount) {
        accountsStore.updateAccount(destAccount.id, {
          balance: destAccount.balance - tx.amount,
        });
      }

      // Delete from Freelance Store
      useFreelanceStore.getState().deleteIncome(id);
    }
  },

  getTransactionsByMonth: (month: string) => {
    return get().transactions.filter((t) => t.date.startsWith(month));
  },

  getTransactionsByDate: (date: string) => {
    return get().transactions.filter((t) => t.date === date);
  },

  filters: {
    startDate: "",
    endDate: "",
    fromSource: "",
    toSource: "",
    category: "",
    fromCC: null,
  },

  setFilters: (newFilters: Partial<SimpleTransactionFilters>) => {
    set({ filters: { ...get().filters, ...newFilters } });
  },

  resetFilters: () => {
    set({
      filters: {
        startDate: "",
        endDate: "",
        fromSource: "",
        toSource: "",
        category: "",
        fromCC: null,
      },
    });
  },

  applyFilters: (tx: SimpleTransaction) => {
    const filters = get().filters;
    
    // Advanced Filters
    const dateRangeMatch =
      (!filters.startDate || tx.date >= filters.startDate) &&
      (!filters.endDate || tx.date <= filters.endDate);

    const fromMatch =
      !filters.fromSource ||
      tx.fromBank === filters.fromSource ||
      tx.creditCardName === filters.fromSource;

    const toMatch = !filters.toSource || tx.toBank === filters.toSource;

    const categoryMatch = !filters.category || tx.category === filters.category;

    const ccMatch = filters.fromCC === null || tx.fromCC === filters.fromCC;

    return dateRangeMatch && fromMatch && toMatch && categoryMatch && ccMatch;
  },
}));
