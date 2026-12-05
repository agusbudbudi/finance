import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { AlertTriangle } from "lucide-react";

interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" = red confirm button (default, for deletes). */
  tone?: "danger" | "default";
}

interface ConfirmState {
  current: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null;
  open: (opts: ConfirmOptions) => Promise<boolean>;
  close: (ok: boolean) => void;
}

const useConfirmStore = create<ConfirmState>((set, get) => ({
  current: null,
  open: (opts) =>
    new Promise<boolean>((resolve) => {
      get().current?.resolve(false); // settle any dialog still open
      set({ current: { ...opts, resolve } });
    }),
  close: (ok) => {
    get().current?.resolve(ok);
    set({ current: null });
  },
}));

/** Promise-based replacement for window.confirm. Resolves true on confirm, false on cancel/dismiss. */
export const confirmDialog = (opts: ConfirmOptions) => useConfirmStore.getState().open(opts);

/** Mount once (AppLayout). */
export const ConfirmDialogHost = () => {
  const current = useConfirmStore((s) => s.current);
  const close = useConfirmStore((s) => s.close);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!current) return;
    confirmBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Capture phase + stop so an underlying Modal doesn't also close.
        e.stopImmediatePropagation();
        e.preventDefault();
        close(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [current, close]);

  if (!current) return null;

  const danger = (current.tone ?? "danger") === "danger";

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-200"
      onClick={() => close(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={current.description ? "confirm-desc" : undefined}
        className="w-full max-w-sm rounded-xl border border-gray-100 bg-white p-5 shadow-xl animate-in zoom-in-95 duration-200 dark:border-gray-800 dark:bg-gray-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              danger ? "bg-rose-50 text-rose-500 dark:bg-rose-900/30" : "bg-primary-50 text-primary-500 dark:bg-primary-900/30"
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h3 id="confirm-title" className="text-base font-semibold text-gray-900 dark:text-white">
              {current.title}
            </h3>
            {current.description && (
              <p id="confirm-desc" className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {current.description}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => close(false)}
            className="flex h-11 flex-1 items-center justify-center rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            {current.cancelLabel ?? "Cancel"}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={() => close(true)}
            className={`flex h-11 flex-1 items-center justify-center rounded-lg text-sm font-semibold text-white ${
              danger ? "bg-rose-500 hover:bg-rose-600" : "bg-primary-500 hover:bg-primary-600"
            }`}
          >
            {current.confirmLabel ?? (danger ? "Delete" : "Confirm")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
