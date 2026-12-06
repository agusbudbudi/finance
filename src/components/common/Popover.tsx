import { CSSProperties, ReactNode, RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface PopoverProps {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Match the anchor's width (dropdowns) or use content width (calendar). */
  matchWidth?: boolean;
  estimatedHeight?: number;
  /** Horizontal alignment to the anchor: "start" = left edges, "end" = right edges (menus at the right of the screen). */
  align?: "start" | "end";
  className?: string;
  /** Clicks inside popovers opened from within this one (e.g. date pickers in a tray) do not close it. */
  keepOpenForNested?: boolean;
}

/**
 * Floating panel rendered in a portal with fixed positioning, so it is never
 * clipped by scrollable parents (drawer body, tables). Flips above the anchor
 * when there is not enough room below. Closes on outside click and Escape.
 */
export const Popover = ({
  anchorRef,
  open,
  onClose,
  children,
  matchWidth = true,
  estimatedHeight = 280,
  align = "start",
  className = "",
  keepOpenForNested = false,
}: PopoverProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  // Start fixed + hidden so the first measurement uses the panel's own (shrink-to-fit)
  // width; as a static block it would measure full page width and get pushed to the left edge.
  const hiddenStyle: CSSProperties = { position: "fixed", top: 0, left: 0, visibility: "hidden", zIndex: 10000 };
  const [style, setStyle] = useState<CSSProperties>(hiddenStyle);

  useEffect(() => {
    if (!open) setStyle(hiddenStyle);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      if (!a) return;
      const h = panelRef.current?.offsetHeight || estimatedHeight;
      const w = Math.max(matchWidth ? a.width : 0, panelRef.current?.offsetWidth || 0);
      const below = window.innerHeight - a.bottom;
      const top = below < h + 8 && a.top > below ? a.top - h - 4 : a.bottom + 4;
      const preferred = align === "end" ? a.right - w : a.left;
      const left = Math.max(8, Math.min(preferred, window.innerWidth - w - 8));
      setStyle({ position: "fixed", top, left, minWidth: matchWidth ? Math.max(a.width, 140) : undefined, zIndex: 10000 });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, anchorRef, matchWidth, estimatedHeight, align]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || anchorRef.current?.contains(t)) return;
      // A popover opened from inside this one (e.g. a date picker in a filter tray) is not an outside click.
      if (keepOpenForNested && t instanceof Element && t.closest("[data-popover]")) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        anchorRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open, onClose, anchorRef, keepOpenForNested]);

  if (!open) return null;
  return createPortal(
    <div
      ref={panelRef}
      data-popover
      style={style}
      className={`rounded-lg border border-gray-200 bg-white shadow-lg shadow-black/5 dark:border-gray-800 dark:bg-gray-900 ${className}`}
    >
      {children}
    </div>,
    document.body,
  );
};

/** Shared trigger look: matches the brand-new inputs. */
export const triggerClass = (disabled?: boolean, size: "md" | "sm" = "md") =>
  `flex w-full items-center gap-2 rounded-lg border border-gray-200 bg-white text-left text-gray-900 outline-none transition-colors focus-visible:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-500/20 dark:border-gray-800 dark:bg-gray-900 dark:text-white ${
    size === "sm" ? "h-10 px-3 text-sm" : "h-11 px-3.5 text-sm"
  } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-gray-300 dark:hover:border-gray-700"}`;
