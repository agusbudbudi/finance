import { create } from "zustand";
import {
  CreditCard,
  CreditCardStore,
  CreditCardStatement,
  CreditCardTransaction,
} from "../types/creditCard";
import { StorageService } from "../services/storage/storageService";
import { CreditCardCalculator } from "../services/calculations/creditCardCalculator";
import { dueDateFor } from "../utils/recurring";
import { addMonths, format } from "date-fns";

export const useCreditCardStore = create<CreditCardStore>((set, get) => ({
  cards: StorageService.get<CreditCard[]>("creditCards") || [],

  setCards: async (cards: CreditCard[]) => {
    await StorageService.set("creditCards", cards);
    set({ cards });
  },

  addCard: async (card: CreditCard) => {
    const updated = [...get().cards, card];
    await StorageService.set("creditCards", updated);
    set({ cards: updated });
  },

  updateCard: async (id: string, updates: Partial<CreditCard>) => {
    const updated = get().cards.map((card) => {
      if (card.id === id) {
        const merged = { ...card, ...updates };

        // If limit changed, recalculate standard metrics
        if (updates.creditLimit !== undefined) {
          merged.currentMonth = {
            ...merged.currentMonth,
            availableCredit: CreditCardCalculator.getAvailableCredit(
              merged.creditLimit,
              merged.currentMonth.spent,
            ),
            utilizationRate: CreditCardCalculator.getUtilizationRate(
              merged.currentMonth.spent,
              merged.creditLimit,
            ),
          };
        }
        return merged;
      }
      return card;
    });
    await StorageService.set("creditCards", updated);
    set({ cards: updated });
  },

  addTransaction: async (cardId: string, transaction: CreditCardTransaction) => {
    const updated = get().cards.map((card) => {
      if (card.id === cardId) {
        // Simple logic: add to current cycle transactions if there were any,
        // or just assume it's part of the current month's spending
        const newSpent = card.currentMonth.spent + transaction.amount;
        const newTransactions = [
          transaction,
          ...(card.currentMonth.transactions || []),
        ];
        return {
          ...card,
          currentMonth: {
            ...card.currentMonth,
            spent: newSpent,
            transactions: newTransactions,
            availableCredit: CreditCardCalculator.getAvailableCredit(
              card.creditLimit,
              newSpent,
            ),
            utilizationRate: CreditCardCalculator.getUtilizationRate(
              newSpent,
              card.creditLimit,
            ),
          },
        };
      }
      return card;
    });

    await StorageService.set("creditCards", updated);
    set({ cards: updated });
  },

  removeTransaction: async (cardId: string, transactionId: string) => {
    let removed = false;
    const updated = get().cards.map((card) => {
      if (card.id !== cardId) return card;
      const txs = card.currentMonth.transactions || [];
      const tx = txs.find((t) => t.id === transactionId);
      if (!tx) return card;
      removed = true;
      const newSpent = Math.max(0, card.currentMonth.spent - tx.amount);
      return {
        ...card,
        currentMonth: {
          ...card.currentMonth,
          spent: newSpent,
          transactions: txs.filter((t) => t.id !== transactionId),
          availableCredit: CreditCardCalculator.getAvailableCredit(card.creditLimit, newSpent),
          utilizationRate: CreditCardCalculator.getUtilizationRate(newSpent, card.creditLimit),
        },
      };
    });
    if (!removed) return false;
    await StorageService.set("creditCards", updated);
    set({ cards: updated });
    return true;
  },

  closeCycle: async (cardId: string) => {
    const card = get().cards.find((c) => c.id === cardId);
    if (!card) throw new Error("missing");
    const txs = card.currentMonth.transactions || [];
    if (txs.length === 0 || card.currentMonth.spent <= 0) throw new Error("empty");

    const today = new Date();
    const month = format(today, "yyyy-MM");
    if (card.statements.some((st) => st.month === month)) throw new Error("exists");

    const statement: CreditCardStatement = {
      id: crypto.randomUUID(),
      month,
      statementDate: format(today, "yyyy-MM-dd"),
      dueDate: dueDateFor(format(addMonths(today, 1), "yyyy-MM"), card.billingCycle.dueDate),
      totalSpent: card.currentMonth.spent,
      isPaid: false,
      paidAt: null,
      transactions: txs,
    };

    const updated = get().cards.map((c) =>
      c.id === cardId
        ? {
            ...c,
            statements: [statement, ...c.statements],
            currentMonth: {
              spent: 0,
              transactions: [],
              availableCredit: CreditCardCalculator.getAvailableCredit(c.creditLimit, 0),
              utilizationRate: 0,
            },
          }
        : c,
    );
    await StorageService.set("creditCards", updated);
    set({ cards: updated });
    return statement;
  },

  markStatementPaid: async (cardId: string, statementId: string) => {
    const updated = get().cards.map((card) => {
      if (card.id === cardId) {
        const updatedStatements = card.statements.map((stmt) =>
          stmt.id === statementId
            ? { ...stmt, isPaid: true, paidAt: new Date().toISOString() }
            : stmt,
        );
        return { ...card, statements: updatedStatements };
      }
      return card;
    });

    await StorageService.set("creditCards", updated);
    set({ cards: updated });
  },
}));
