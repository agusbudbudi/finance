import { useEffect } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

type ToastTone = "success" | "error";
interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastState {
  toasts: ToastItem[];
  push: (t: Omit<ToastItem, "id">) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;

const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (t) => set((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id: nextId++ }] })), // keep max 3
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Fire-and-forget notifications, callable from anywhere (components, stores, handlers). */
export const toast = {
  success: (title: string, description?: string) => useToastStore.getState().push({ tone: "success", title, description }),
  error: (title: string, description?: string) => useToastStore.getState().push({ tone: "error", title, description }),
};

const ToastCard = ({ item }: { item: ToastItem }) => {
  const dismiss = useToastStore((s) => s.dismiss);

  useEffect(() => {
    const t = setTimeout(() => dismiss(item.id), item.tone === "error" ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [item.id, item.tone, dismiss]);

  const Icon = item.tone === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={item.tone === "error" ? "alert" : "status"}
      className={`pointer-events-auto flex w-full items-start gap-3 rounded-lg border p-3.5 shadow-lg animate-in fade-in slide-in-from-top-2 duration-200 ${
        item.tone === "success"
          ? "border-emerald-300 bg-emerald-50 shadow-emerald-500/10 dark:border-emerald-700 dark:bg-emerald-950"
          : "border-rose-300 bg-rose-50 shadow-rose-500/10 dark:border-rose-700 dark:bg-rose-950"
      }`}
    >
      <Icon
        className={`mt-0.5 h-5 w-5 shrink-0 ${item.tone === "success" ? "text-emerald-500" : "text-rose-500"}`}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900 dark:text-white">{item.title}</p>
        {item.description && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{item.description}</p>}
      </div>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label="Dismiss"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

/** Mount once (AppLayout). Top-center, just below the header. */
export const Toaster = () => {
  const toasts = useToastStore((s) => s.toasts);
  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-16 z-[10001] mx-auto flex max-w-[400px] flex-col items-center gap-2"
    >
      {toasts.map((t) => (
        <ToastCard key={t.id} item={t} />
      ))}
    </div>,
    document.body,
  );
};
