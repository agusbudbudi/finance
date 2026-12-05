import { create } from "zustand";
import type { Bill, BillStore } from "../types/bill";
import { StorageService } from "../services/storage/storageService";

const KEY = "simpleBills";

export const useBillStore = create<BillStore>((set, get) => ({
  bills: StorageService.get<Bill[]>(KEY) || [],

  addBill: async (bill) => {
    const updated = [...get().bills, bill];
    await StorageService.set(KEY, updated);
    set({ bills: updated });
  },

  updateBill: async (id, updates) => {
    const updated = get().bills.map((b) => (b.id === id ? { ...b, ...updates } : b));
    await StorageService.set(KEY, updated);
    set({ bills: updated });
  },

  deleteBill: async (id) => {
    const updated = get().bills.filter((b) => b.id !== id);
    await StorageService.set(KEY, updated);
    set({ bills: updated });
  },

  setManuallyPaid: async (id, month, paid) => {
    const updated = get().bills.map((b) => {
      if (b.id !== id) return b;
      const months = new Set(b.manuallyPaid ?? []);
      if (paid) months.add(month);
      else months.delete(month);
      return { ...b, manuallyPaid: [...months].sort() };
    });
    await StorageService.set(KEY, updated);
    set({ bills: updated });
  },
}));
