import React, { useState } from "react";
import { AuthBrandPanel, AuthMobileBrand } from "./AuthBrandPanel";
import { DashboardIllustration } from "./AuthIllustrations";
import { PasswordRevealButton } from "./PasswordRevealButton";
import { supabase } from "../../services/supabase/supabaseClient";
import {
  LogIn,
  UserPlus,
  Mail,
  Lock,
  Loader2,
  AlertCircle,
  TrendingUp,
  CheckCircle2,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import { buttonClass } from "../common/Button";

const FEATURES = [
  { icon: TrendingUp, label: "Wealth Growth Tracking" },
  { icon: ShieldCheck, label: "Encrypted Vault Security" },
  { icon: CheckCircle2, label: "Supabase Cloud Sync" },
];

interface AuthScreenProps {
  /** Which form to open with (landing page "Get started" opens sign-up). */
  initialMode?: "signin" | "signup";
  /** Shows a "Back" link to the landing page when provided. */
  onBack?: () => void;
}

export const AuthScreen = ({ initialMode = "signin", onBack }: AuthScreenProps) => {
  const [isLogin, setIsLogin] = useState(initialMode === "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
          },
        });
        if (error) throw error;
        setMessage("Check your email for the confirmation link!");
      }
    } catch (err) {
      setError((err instanceof Error && err.message) || "An error occurred during authentication");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "h-11 w-full rounded-lg border border-gray-200 bg-white pl-10 pr-3 text-sm text-gray-900 outline-none transition-colors placeholder:text-gray-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 dark:border-gray-800 dark:bg-gray-900 dark:text-white";

  return (
    <div className="fixed inset-0 z-[9999] flex items-stretch overflow-y-auto bg-white dark:bg-gray-950">
      <AuthBrandPanel
        headline="Your money, reconciled every month."
        description="A private personal finance system. Encrypted, and always in sync across your devices."
        features={FEATURES}
        illustration={<DashboardIllustration />}
      />

      {/* Right panel — form */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-sm space-y-7">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}
          <AuthMobileBrand />

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
              {isLogin ? "Welcome back" : "Create your account"}
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {isLogin ? "Sign in to continue to Fidom." : "Start managing your finances securely."}
            </p>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950 dark:text-rose-400">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}
          {message && (
            <div role="status" className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950 dark:text-emerald-400">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{message}</p>
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="name@example.com"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  required
                  placeholder="••••••••"
                  className={inputClass.replace("pr-3", "pr-11")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <PasswordRevealButton
                  visible={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                  controls="auth-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={buttonClass("primary", "lg", "w-full")}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isLogin ? (
                <LogIn className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              {loading ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError(null);
                setMessage(null);
              }}
              className="font-semibold text-primary-500 hover:text-primary-600"
            >
              {isLogin ? "Sign up" : "Sign in"}
            </button>
          </p>

          <p className="text-center text-[11px] text-gray-400 dark:text-gray-600">
            Secured by Supabase · Encrypted vault
          </p>
        </div>
      </div>
    </div>
  );
};
