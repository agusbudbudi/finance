import { create } from "zustand";
import { StorageService } from "../services/storage/storageService";

/** Closing balance taken from an imported bank e-statement. Feeds monthly reconciliation. */
export interface StatementBalance {
  bank: string; // e.g. "Jago", "BCA"
  month: string; // YYYY-MM
  openingBalance: number;
  closingBalance: number;
  fileName: string;
  importedAt: string;
}

interface StatementStore {
  statements: StatementBalance[];
  saveStatement: (s: StatementBalance) => Promise<void>;
  getStatement: (bank: string, month: string) => StatementBalance | undefined;
}

const KEY = "statementBalances";

export const useStatementStore = create<StatementStore>((set, get) => ({
  statements: StorageService.get<StatementBalance[]>(KEY) || [],

  // One record per bank per month; re-importing replaces it.
  saveStatement: async (s) => {
    const updated = [...get().statements.filter((x) => !(x.bank === s.bank && x.month === s.month)), s];
    await StorageService.set(KEY, updated);
    set({ statements: updated });
  },

  getStatement: (bank, month) => get().statements.find((x) => x.bank === bank && x.month === month),
}));
