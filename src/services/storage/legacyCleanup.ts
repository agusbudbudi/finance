import { StorageService } from "./storageService";

/**
 * Storage keys written by features that no longer exist (the removed full mode):
 * monthly budgets, side income, recurring bills, the seed flag and the mode switch.
 * Nothing reads them any more.
 */
export const OBSOLETE_KEYS = [
  "monthlyBudgets",
  "freelanceIncome",
  "recurring_tx",
  "app_initialized",
  "simple_mode",
] as const;

const DONE_FLAG = "fidom_cleanup_full_mode_v1";

/** Skip obsolete keys when restoring an older backup, so they don't come back. */
export const withoutObsoleteKeys = (data: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(data).filter(([key]) => !(OBSOLETE_KEYS as readonly string[]).includes(key)));

/**
 * One-time purge of the obsolete keys, locally and in the cloud. Run it after the vault is unlocked
 * and the first sync is done: removing earlier would let the sync pull the keys back from the cloud.
 */
export const purgeObsoleteData = (): void => {
  try {
    if (localStorage.getItem(DONE_FLAG)) return;
    for (const key of OBSOLETE_KEYS) {
      if (StorageService.has(key)) StorageService.remove(key);
    }
    localStorage.setItem(DONE_FLAG, new Date().toISOString());
  } catch (err) {
    console.error("Legacy data cleanup failed:", err);
  }
};
