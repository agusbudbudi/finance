import { create } from "zustand";
import { format } from "date-fns";

const SIMPLE_MODE_KEY = "finance_simple_mode";
const SIMPLE_MONTH_KEY = "fidom_simple_month";

/** Month shared by every Simple Mode page; kept for the tab session so a reload stays on it. */
const initialSimpleMonth = (): string => {
  try {
    const saved = sessionStorage.getItem(SIMPLE_MONTH_KEY);
    if (saved && /^\d{4}-\d{2}$/.test(saved)) return saved;
  } catch {
    // storage unavailable: fall back to the current month
  }
  return format(new Date(), "yyyy-MM");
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
  openImport: () => void;
  closeImport: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  isSidebarOpen: false,
  isSidebarCollapsed: false,
  isSimpleMode: localStorage.getItem(SIMPLE_MODE_KEY) === "true",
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
  openImport: () => set({ isImportOpen: true, isSidebarOpen: false }),
  closeImport: () => set({ isImportOpen: false }),
}));
