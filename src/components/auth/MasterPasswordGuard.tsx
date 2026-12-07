import React, { useState } from "react";
import { useAuthStore } from "../../stores/useAuthStore";
import { Lock, Unlock, ShieldAlert, Loader2, ShieldCheck, Cloud, TrendingUp, LogOut } from "lucide-react";
import { AuthBrandPanel, AuthMobileBrand } from "./AuthBrandPanel";
import { PasswordRevealButton } from "./PasswordRevealButton";
import { VaultIllustration } from "./AuthIllustrations";
import { CloudSyncService } from "../../services/supabase/cloudSyncService";
import { SupabaseStorageService } from "../../services/supabase/supabaseStorageService";
import { StorageService } from "../../services/storage/storageService";
import { rehydrateStores } from "../../services/storage/storeHydration";
import { purgeObsoleteData } from "../../services/storage/legacyCleanup";
import { buttonClass } from "../common/Button";

const VAULT_FEATURES = [
  { icon: ShieldCheck, label: "AES-256 client-side encryption" },
  { icon: Cloud, label: "Supabase cloud backup" },
  { icon: TrendingUp, label: "Full financial history" },
];

export const MasterPasswordGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isUnlocked, setMasterPassword, user, signOut } = useAuthStore();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError(true);
      return;
    }

    setIsSyncing(true);
    setError(false);
    try {
      const isValid = await SupabaseStorageService.verifyMasterPassword(password);
      if (!isValid) {
        setError(true);
        return;
      }
      await StorageService.unlockSession(password);
      rehydrateStores();
      setMasterPassword(password);
      const syncResult = await CloudSyncService.performInitialSync(password);
      if (syncResult.migrated.length > 0) {
        rehydrateStores();
      }
      // After the sync, so the cloud can't hand the removed keys back.
      purgeObsoleteData();
    } catch (err) {
      console.error("Initial sync/verification failed:", err);
      setError(true);
    } finally {
      setIsSyncing(false);
    }
  };

  if (isUnlocked) {
    return <>{children}</>;
  }

  const passwordTooShort = password.length < 6;

  return (
    <div className="fixed inset-0 z-[9999] flex items-stretch overflow-y-auto bg-white dark:bg-gray-950">
      <AuthBrandPanel
        headline="Your vault is locked."
        description="Your data is encrypted end to end. Enter your Master Password to decrypt and sync your records."
        features={VAULT_FEATURES}
        illustration={<VaultIllustration />}
      />

      {/* Right panel: form */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-sm space-y-7">
          <AuthMobileBrand />

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Unlock vault</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Enter your Master Password to access your financial data.
            </p>
          </div>

          {/* Account session strip */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2.5 dark:border-gray-800">
            <div className="min-w-0">
              <p className="text-[11px] text-gray-400">Signed in as</p>
              <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={() => signOut()}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-gray-500 hover:bg-rose-50 hover:text-rose-600 dark:text-gray-400 dark:hover:bg-rose-900/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="master-password" className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">
                Master Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="master-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  aria-invalid={error}
                  aria-describedby={error ? "master-password-error" : undefined}
                  className={`h-11 w-full rounded-lg border bg-white pl-10 pr-11 text-sm text-gray-900 outline-none transition-colors placeholder:text-gray-400 focus:ring-2 dark:bg-gray-900 dark:text-white ${
                    error
                      ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-700"
                      : "border-gray-200 focus:border-primary-500 focus:ring-primary-500/15 dark:border-gray-800"
                  }`}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(false);
                  }}
                  autoFocus
                />
                <PasswordRevealButton
                  visible={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                  controls="master-password"
                />
              </div>
              {error && (
                <p id="master-password-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-500">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {passwordTooShort
                    ? "Password must be at least 6 characters."
                    : "Incorrect Master Password. Please try again."}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSyncing}
              className={buttonClass("primary", "lg", "w-full")}
            >
              {isSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unlock className="h-4 w-4" />}
              {isSyncing ? "Syncing & decrypting…" : "Unlock vault"}
            </button>
          </form>

          {/* Warning */}
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/40 dark:bg-amber-950">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1.5 text-xs leading-relaxed">
              <p className="text-amber-800 dark:text-amber-300">
                <strong>Penting:</strong> Password ini <strong>tidak bisa diganti</strong> dan tidak ada fitur "Lupa
                Password". Jika lupa, data di cloud tidak bisa dibuka selamanya.
              </p>
              <p className="text-amber-700/80 dark:text-amber-400/70">
                This password cannot be changed. If lost, your encrypted data cannot be recovered.
              </p>
            </div>
          </div>

          <p className="text-center text-[11px] text-gray-400 dark:text-gray-600">
            Secured by Supabase · AES-256 encryption
          </p>
        </div>
      </div>
    </div>
  );
};
