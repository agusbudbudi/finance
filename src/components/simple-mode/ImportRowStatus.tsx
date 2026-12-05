import { useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, Circle, Loader2 } from "lucide-react";

/** Per-row progress while an import runs. */
export type RowImportStatus = "queued" | "saving" | "done" | "error";

const LABEL: Record<RowImportStatus, string> = {
  queued: "Waiting to import",
  saving: "Importing…",
  done: "Imported",
  error: "Couldn't import",
};

/**
 * Status icon at the end of an import row: hollow circle (queued), spinner (saving),
 * green check (imported) or red alert (failed). The row being saved scrolls into view.
 */
export const ImportRowStatus = ({ status }: { status: RowImportStatus }) => {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (status === "saving") ref.current?.scrollIntoView({ block: "nearest" });
  }, [status]);

  return (
    <span ref={ref} role="img" aria-label={LABEL[status]} title={LABEL[status]} className="flex h-5 w-5 shrink-0 items-center justify-center">
      {status === "queued" && <Circle className="h-4 w-4 text-gray-300 dark:text-gray-600" aria-hidden="true" />}
      {status === "saving" && <Loader2 className="h-4 w-4 animate-spin text-primary-500" aria-hidden="true" />}
      {status === "done" && <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden="true" />}
      {status === "error" && <AlertCircle className="h-5 w-5 text-rose-500" aria-hidden="true" />}
    </span>
  );
};
