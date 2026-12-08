import { useUIStore } from "../../stores/useUIStore";
import { TransactionModal } from "./TransactionModal";

/**
 * App-wide quick log: add an expense or income from any page without going to
 * Spending or Income first. Opened from the header via `useUIStore().openQuickLog()`.
 * Uses the centered modal: the side drawer needs a flex-row page layout, which AppLayout lacks.
 */
export const QuickLogHost = () => {
  const isOpen = useUIStore((s) => s.isQuickLogOpen);
  const type = useUIStore((s) => s.quickLogType);
  const close = useUIStore((s) => s.closeQuickLog);

  return <TransactionModal isOpen={isOpen} onClose={close} type={type} />;
};
