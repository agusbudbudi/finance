import { ReactNode, useEffect } from "react";
import { X } from "lucide-react";

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Sticky action bar under the scrollable body. */
  footer?: ReactNode;
  /** Close on Escape. Off by default so a Modal opened above the drawer doesn't close both. */
  closeOnEscape?: boolean;
}

/**
 * Side panel for view/edit flows.
 * - Mobile: full-height slide-over from the right with a backdrop.
 * - Desktop (md+): sticky 400px column next to the page content, so the page must be laid out as
 *   `<div className="flex w-full items-start"><div className="min-w-0 flex-1">…</div><Drawer/></div>`.
 * Body content only mounts while open, so forms reset naturally.
 */
export const Drawer = ({ isOpen, onClose, title, children, footer, closeOnEscape = false }: DrawerProps) => {
  useEffect(() => {
    if (!closeOnEscape || !isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeOnEscape, isOpen, onClose]);

  // Don't leave focus on an element inside a panel that's now hidden/inert.
  useEffect(() => {
    if (!isOpen && document.activeElement instanceof HTMLElement && document.activeElement.closest("[data-drawer]")) {
      document.activeElement.blur();
    }
  }, [isOpen]);

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-[60] bg-black/40 md:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        data-drawer
        aria-label={title}
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`fixed inset-y-0 right-0 z-[70] w-full max-w-md transition-all duration-300 ease-out md:sticky md:top-0 md:z-auto md:max-w-none md:shrink-0 md:self-start md:translate-x-0 md:overflow-hidden ${
          isOpen ? "translate-x-0 md:ml-5 md:w-[400px] md:opacity-100" : "translate-x-full md:ml-0 md:w-0 md:opacity-0"
        }`}
      >
        <div className="flex h-full w-full flex-col bg-white md:h-[calc(100dvh-6rem)] md:w-[400px] md:rounded-lg md:border md:border-gray-100 dark:bg-gray-900 md:dark:border-gray-800">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800">
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">{isOpen && children}</div>
          {footer && <div className="border-t border-gray-100 px-5 py-4 dark:border-gray-800">{footer}</div>}
        </div>
      </aside>
    </>
  );
};
