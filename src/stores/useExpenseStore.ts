import { create } from "zustand";
import { Expense, ExpenseStore } from "../types/expense";
import { StorageService } from "../services/storage/storageService";
import { useAccountsStore } from "./useAccountsStore";
import { useCreditCardStore } from "./useCreditCardStore";
import { useBudgetStore } from "./useBudgetStore";
import { localMonth } from "../utils/dates";
import { useRecurringStore } from "./useRecurringStore";

export const useExpenseStore = create<ExpenseStore>((set, get) => ({
  expenses: StorageService.get<Expense[]>("expenses") || [],

  addExpense: async (expense: Expense) => {
    const updated = [expense, ...get().expenses];
    await StorageService.set("expenses", updated);
    set({ expenses: updated });

    // Sync with budget
    const month = localMonth(expense.date);
    const monthExpenses = updated.filter(e => localMonth(e.date) === month);
    useBudgetStore.getState().syncExpenses(month, monthExpenses);

    // Auto-deduct balance logic
    if (expense.accountType === "bank") {
      const accountsStore = useAccountsStore.getState();
      const account = accountsStore.getAccountById(expense.accountId);
      if (account) {
        await accountsStore.updateAccount(expense.accountId, {
          balance: account.balance - expense.amount,
        });
      }
    } else if (expense.accountType === "credit_card") {
      const ccStore = useCreditCardStore.getState();
      await ccStore.addTransaction(expense.accountId, {
        id: expense.id,
        date: expense.date,
        amount: expense.amount,
        category: expense.category,
        merchant: expense.note || "General Expense",
      });
    }
  },

  updateExpense: async (id: string, updates: Partial<Expense>) => {
    const updated = get().expenses.map((e) =>
      e.id === id ? { ...e, ...updates } : e,
    );
    await StorageService.set("expenses", updated);
    set({ expenses: updated });

    // Sync with budget
    const expense = updated.find(e => e.id === id);
    if (expense) {
      const month = localMonth(expense.date);
      const monthExpenses = updated.filter(e => localMonth(e.date) === month);
      useBudgetStore.getState().syncExpenses(month, monthExpenses);
    }
  },

  editExpense: async (id, next) => {
    const old = get().expenses.find((e) => e.id === id);
    if (!old) return;
    const merged: Expense = { ...old, ...next };

    // 1. Undo the old effect. A card charge that was already billed can't be taken back here.
    if (old.accountType === "credit_card") {
      const removed = await useCreditCardStore.getState().removeTransaction(old.accountId, old.id);
      if (!removed) throw new Error("billed");
    } else {
      const acc = useAccountsStore.getState().getAccountById(old.accountId);
      if (acc) await useAccountsStore.getState().updateAccount(acc.id, { balance: acc.balance + old.amount });
    }

    // 2. Save the edited record (same id, so links like a posted recurring bill stay intact).
    const updated = get().expenses.map((e) => (e.id === id ? merged : e));
    await StorageService.set("expenses", updated);
    set({ expenses: updated });

    // 3. Apply the new effect (fresh state — the account may be the same one we just refunded).
    if (merged.accountType === "credit_card") {
      await useCreditCardStore.getState().addTransaction(merged.accountId, {
        id: merged.id,
        date: merged.date,
        amount: merged.amount,
        category: merged.category,
        merchant: merged.note || "General Expense",
      });
    } else {
      const acc = useAccountsStore.getState().getAccountById(merged.accountId);
      if (acc) await useAccountsStore.getState().updateAccount(acc.id, { balance: acc.balance - merged.amount });
    }

    // 4. Re-sync budget spend for both the old and the new month.
    for (const month of new Set([localMonth(old.date), localMonth(merged.date)])) {
      useBudgetStore.getState().syncExpenses(month, updated.filter((e) => localMonth(e.date) === month));
    }
  },

  deleteExpense: async (id: string) => {
    const expense = get().expenses.find((e) => e.id === id);
    if (!expense) return;

    const updated = get().expenses.filter((e) => e.id !== id);
    await StorageService.set("expenses", updated);
    set({ expenses: updated });

    // Sync with budget
    const month = localMonth(expense.date);
    const monthExpenses = updated.filter(e => localMonth(e.date) === month);
    useBudgetStore.getState().syncExpenses(month, monthExpenses);

    // Revert balance deduction (Refund)
    if (expense.accountType === "bank") {
      const accountsStore = useAccountsStore.getState();
      const account = accountsStore.getAccountById(expense.accountId);
      if (account) {
        await accountsStore.updateAccount(expense.accountId, {
          balance: account.balance + expense.amount,
        });
      }
    } else if (expense.accountType === "credit_card") {
      // addExpense mirrors the expense into the card's current cycle with the same id.
      // If that cycle was already billed into a statement, the charge stays on the statement.
      await useCreditCardStore.getState().removeTransaction(expense.accountId, expense.id);
    }

    // If this expense came from posting a recurring bill, mark that bill as not posted again.
    const recurring = useRecurringStore.getState();
    const postedMonth = localMonth(expense.date);
    const source = recurring.subscriptions.find(
      (sub) =>
        sub.postedExpenseId === expense.id ||
        // Posts made before postedExpenseId existed: match on what postTransaction wrote.
        (!sub.postedExpenseId &&
          sub.lastPosted === postedMonth &&
          sub.month === postedMonth &&
          expense.note === `Recurring: ${sub.name}` &&
          sub.accountId === expense.accountId &&
          sub.amount === expense.amount),
    );
    if (source) {
      await recurring.updateSubscription(source.id, { lastPosted: undefined, postedExpenseId: undefined });
    }
  },

  getExpensesByMonth: (month: string) => {
    return get().expenses.filter((e) => localMonth(e.date) === month);
  },
}));
