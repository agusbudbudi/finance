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
import { withUsage } from "../utils/creditCard";
import { addMonths, format, parseISO } from "date-fns";

export const useCreditCardStore = create<CreditCardStore>((set, get) => {
  /** Save cards with their limit figures refreshed (unpaid statements count as used). */
  const commit = async (cards: CreditCard[]) => {
    const next = cards.map(withUsage);
    await StorageService.set("creditCards", next);
    set({ cards: next });
  };
  return {
    cards: StorageService.get<CreditCard[]>("creditCards") || [],

    setCards: async (cards: CreditCard[]) => {
      await commit(cards);
    },

    addCard: async (card: CreditCard) => {
      const updated = [...get().cards, card];
      await commit(updated);
    },

    removeCard: async (id: string) => {
      const updated = get().cards.filter((c) => c.id !== id);
      await commit(updated);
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
      await commit(updated);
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

      await commit(updated);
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
      await commit(updated);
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
      await commit(updated);
      return statement;
    },

    autoCloseCycles: async (today = new Date()) => {
      const todayStr = format(today, "yyyy-MM-dd");
      const thisMonth = format(today, "yyyy-MM");
      const created: CreditCardStatement[] = [];

      const updated = get().cards.map((card) => {
        let txs = card.currentMonth.transactions || [];
        if (txs.length === 0) return card;
        const statements = [...card.statements];
        const day = card.billingCycle.statementDate;

        // First month to look at: the one after the latest statement, else the earliest charge's.
        const lastMonth = statements.map((s) => s.month).sort().pop();
        let month = lastMonth
          ? format(addMonths(parseISO(`${lastMonth}-01`), 1), "yyyy-MM")
          : txs.map((t) => t.date.slice(0, 7)).sort()[0];

        for (; month <= thisMonth && txs.length > 0; month = format(addMonths(parseISO(`${month}-01`), 1), "yyyy-MM")) {
          const statementDate = dueDateFor(month, day);
          if (statementDate > todayStr) break; // this month's statement day hasn't come yet
          if (statements.some((s) => s.month === month)) continue; // closed by hand already
          const billed = txs.filter((t) => t.date.slice(0, 10) <= statementDate);
          if (billed.length === 0) continue; // nothing to bill → no empty statement
          const statement: CreditCardStatement = {
            id: crypto.randomUUID(),
            month,
            statementDate,
            dueDate: dueDateFor(format(addMonths(parseISO(`${month}-01`), 1), "yyyy-MM"), card.billingCycle.dueDate),
            totalSpent: billed.reduce((s, t) => s + t.amount, 0),
            isPaid: false,
            paidAt: null,
            transactions: billed,
          };
          statements.unshift(statement);
          created.push(statement);
          txs = txs.filter((t) => !billed.includes(t));
        }

        if (statements.length === card.statements.length) return card;
        const spent = txs.reduce((s, t) => s + t.amount, 0);
        return {
          ...card,
          statements,
          currentMonth: {
            spent,
            transactions: txs,
            availableCredit: CreditCardCalculator.getAvailableCredit(card.creditLimit, spent),
            utilizationRate: CreditCardCalculator.getUtilizationRate(spent, card.creditLimit),
          },
        };
      });

      if (created.length === 0) return [];
      await commit(updated);
      return created;
    },

    applyBillPayment: async ({ txId, cardId, date, amount }) => {
      // No card named → look at every card's statements.
      const candidates = cardId ? get().cards.filter((c) => c.id === cardId) : get().cards;
      const day = date.slice(0, 10);
      // Oldest first, so a late payment settles the bill that has waited longest.
      const target = candidates
        .flatMap((c) => c.statements.map((s) => ({ cardId: c.id, s })))
        .filter(({ s }) => !s.isPaid && s.statementDate.slice(0, 10) <= day && s.totalSpent <= amount)
        .sort((a, b) => a.s.statementDate.localeCompare(b.s.statementDate))[0];
      if (!target) return null;

      const paid: CreditCardStatement = { ...target.s, isPaid: true, paidAt: day, paidByTxId: txId };
      const updated = get().cards.map((c) =>
        c.id === target.cardId ? { ...c, statements: c.statements.map((s) => (s.id === paid.id ? paid : s)) } : c,
      );
      await commit(updated);
      return paid;
    },

    revertBillPayment: async (txId: string) => {
      if (!get().cards.some((c) => c.statements.some((s) => s.paidByTxId === txId))) return;
      const updated = get().cards.map((c) => ({
        ...c,
        statements: c.statements.map((s) =>
          s.paidByTxId === txId ? { ...s, isPaid: false, paidAt: null, paidByTxId: undefined } : s,
        ),
      }));
      await commit(updated);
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

      await commit(updated);
    },
  };
});
