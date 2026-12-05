import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

export const LOAD_MORE_STEP = 20;

/**
 * Show the first `step` items and grow by `step` on each "Load more".
 * Changing any value in `resetKeys` (month, filters, search, ...) collapses back to the first batch.
 */
export const useLoadMore = <T,>(items: T[], resetKeys: unknown[] = [], step = LOAD_MORE_STEP) => {
  const [limit, setLimit] = useState(step);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setLimit(step), [step, ...resetKeys]);
  return {
    visible: items.slice(0, limit),
    shown: Math.min(limit, items.length),
    total: items.length,
    hasMore: items.length > limit,
    loadMore: () => setLimit((l) => l + step),
  };
};

interface LoadMoreProps {
  shown: number;
  total: number;
  hasMore: boolean;
  onLoadMore: () => void;
  /** Plural noun for the count line, e.g. "expenses". */
  noun?: string;
  step?: number;
  className?: string;
}

export const LoadMore = ({ shown, total, hasMore, onLoadMore, noun, step = LOAD_MORE_STEP, className = "" }: LoadMoreProps) => {
  if (total <= step) return null;
  return (
    <div
      className={`flex flex-col items-center gap-2 border-t border-gray-100 px-4 py-3 md:px-5 dark:border-gray-800 ${className}`}
    >
      <span className="text-xs text-gray-500">
        Showing {shown} of {total}
        {noun ? ` ${noun}` : ""}
      </span>
      {hasMore && (
        <button
          type="button"
          onClick={onLoadMore}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          Load more
          <ChevronDown className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
