import { create } from "zustand";
import { defaultSimpleMonth } from "../utils/monthCompare";
import type { StatementBank } from "../services/import/statementTypes";

const SIMPLE_MODE_KEY = "finance_simple_mode";
const SIMPLE_MONTH_KEY = "fidom_simple_month";

/**
 * Month shared by every Simple Mode page; kept for the tab session so a reload stays on it.
 * A fresh session opens on last month during days 1 to 10 (see defaultSimpleMonth).
 */
const initialSimpleMonth = (): string => {
  try {
    const saved = sessionStorage.getItem(SIMPLE_MONTH_KEY);
    if (saved && /^\d{4}-\d{2}$/.test(saved)) return saved;
  } catch {
    // storage unavailable: fall back to the current month
  }
  return defaultSimpleMonth();
};

interface UIState {
  isSidebarOpen: boolean;
  isSidebarCollapsed: boolean;
  isSimpleMode: boolean;
  setSidebarOpen: (isOpen: boolean) => void;
  toggleSidebar: () => void;
  toggleSidebarCollapse: () => void;
  toggleSimpleMode: () => void;
  setSimpleMode: (val: boolean) => void;
  /** Selected month (yyyy-MM) shared across Simple Mode pages. */
  simpleMonth: string;
  setSimpleMonth: (month: string) => void;
  /** App-wide import chooser (statement / Excel), mounted once in AppLayout. */
  isImportOpen: boolean;
  /** Set when a page opens the import for one bank directly (skips the chooser). */
  importBank: StatementBank | null;
  /** Open the import flow; pass a bank to go straight to that bank's e-statement. */
  openImport: (bank?: StatementBank) => void;
  closeImport: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  isSidebarOpen: false,
  isSidebarCollapsed: false,
  // No saved choice: default to Simple Mode.
  isSimpleMode: localStorage.getItem(SIMPLE_MODE_KEY) !== "false",
  setSidebarOpen: (isOpen) => set({ isSidebarOpen: isOpen }),
  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  toggleSidebarCollapse: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  toggleSimpleMode: () =>
    set((state) => {
      const next = !state.isSimpleMode;
      localStorage.setItem(SIMPLE_MODE_KEY, String(next));
      return { isSimpleMode: next };
    }),
  setSimpleMode: (val) => {
    localStorage.setItem(SIMPLE_MODE_KEY, String(val));
    set({ isSimpleMode: val });
  },
  simpleMonth: initialSimpleMonth(),
  setSimpleMonth: (month) => {
    try {
      sessionStorage.setItem(SIMPLE_MONTH_KEY, month);
    } catch {
      // ignore: month still shared in memory
    }
    set({ simpleMonth: month });
  },
  isImportOpen: false,
  importBank: null,
  openImport: (bank) => set({ isImportOpen: true, importBank: bank ?? null, isSidebarOpen: false }),
  closeImport: () => set({ isImportOpen: false, importBank: null }),
}));
