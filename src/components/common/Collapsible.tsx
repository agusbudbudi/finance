import { ReactNode } from "react";

interface CollapsibleProps {
  open: boolean;
  /** Put the same id on the toggle's `aria-controls`. */
  id?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Animated expand/collapse panel for accordions and expandable rows. Animates to the content's
 * natural height (grid rows 0fr to 1fr), so no measuring and no fixed max-height.
 *
 * Children stay mounted while closed; `inert` takes them out of tab order and the accessibility
 * tree. The motion is skipped under `prefers-reduced-motion`.
 *
 * The toggle stays outside, so each screen keeps its own header:
 * `<button aria-expanded={open} aria-controls={id}>` + `<Collapsible open={open} id={id}>`.
 */
export const Collapsible = ({ open, id, className = "", children }: CollapsibleProps) => (
  <div
    id={id}
    inert={!open}
    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
      open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
    } ${className}`}
  >
    <div className="min-h-0 overflow-hidden">{children}</div>
  </div>
);
