import { ReactNode } from "react";

/** Standard page title row: h1 + one-line description on the left, actions on the right. */
export const PageHeader = ({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) => (
  <header className="flex flex-wrap items-center justify-between gap-4">
    <div className="min-w-0">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{title}</h1>
      {description && <p className="text-sm text-gray-500 dark:text-gray-400">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

/** Sticky bottom bar with the page's primary action(s), mobile only. Pages add `pb-28` to their content. */
export const MobileActionBar = ({ children }: { children: ReactNode }) => (
  <div className="fixed inset-x-0 bottom-0 z-50 flex gap-2 border-t border-gray-100 bg-white/90 p-4 backdrop-blur md:hidden dark:border-gray-900 dark:bg-gray-950/90">
    {children}
  </div>
);

/** Label/value table used in detail drawers and confirm dialogs. */
export const DetailList = ({
  rows,
  className = "",
}: {
  rows: [string, ReactNode][];
  className?: string;
}) => (
  <dl
    className={`divide-y divide-gray-100 rounded-lg border border-gray-100 dark:divide-gray-800 dark:border-gray-800 ${className}`}
  >
    {rows.map(([k, v]) => (
      <div key={k} className="flex gap-4 px-4 py-3 text-sm">
        <dt className="w-28 shrink-0 text-gray-500 dark:text-gray-400">{k}</dt>
        <dd className="min-w-0 flex-1 break-words text-gray-900 dark:text-white">{v}</dd>
      </div>
    ))}
  </dl>
);

/**
 * Standard list toolbar: filters on the left (segmented control, selects, "Clear"),
 * search on the right at a fixed width. On mobile the search comes first, full width.
 */
export const FilterBar = ({ search, children }: { search?: ReactNode; children?: ReactNode }) => (
  <div className="flex flex-col-reverse gap-2 md:flex-row md:items-center md:justify-between">
    <div className="flex min-w-0 flex-wrap items-center gap-2">{children}</div>
    {search && <div className="w-full md:w-64 md:shrink-0">{search}</div>}
  </div>
);
