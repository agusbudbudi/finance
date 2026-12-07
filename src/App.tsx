import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { CreditCardPage } from "./pages/CreditCardPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SimpleModePage } from "./pages/SimpleModePage";
import { SimpleSummaryPage } from "./pages/SimpleSummaryPage";
import { SimpleIncomePage } from "./pages/SimpleIncomePage";
import { SimpleBudgetPage } from "./pages/SimpleBudgetPage";
import { SimpleAccountsPage } from "./pages/SimpleAccountsPage";
import { SimpleBillsPage } from "./pages/SimpleBillsPage";
import { SimpleInvestmentsPage } from "./pages/SimpleInvestmentsPage";
import { MasterPasswordGuard } from "./components/auth/MasterPasswordGuard";
import { AuthScreen } from "./components/auth/AuthScreen";
import { LandingPage } from "./components/auth/LandingPage";
import { useAuthStore } from "./stores/useAuthStore";
import { useEffect } from "react";
import "./index.css";

/** Every app page lives under /simple; anything else (old URLs) lands on the summary. */
function SimpleModeRedirect() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const publicPaths = ["/settings", "/auth"]; // Paths outside /simple
    const isPublicPath = publicPaths.some((path) => location.pathname.startsWith(path));
    if (isPublicPath || location.pathname.startsWith("/simple")) return;
    navigate(SUMMARY_PATH, { replace: true });
  }, [location.pathname, navigate]);

  return null;
}

const SUMMARY_PATH = "/simple/summary";

/**
 * "/" is the public landing page for everyone (signed in or not). "/auth" holds sign-in and
 * sign-up. Every other path is the app, behind auth and the vault lock.
 */
function AppRoutes() {
  const { user } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  if (location.pathname === "/") {
    return (
      <LandingPage
        signedIn={!!user}
        onOpenDashboard={() => navigate(SUMMARY_PATH)}
        onSignIn={() => navigate("/auth")}
        onGetStarted={() => navigate("/auth?mode=signup")}
      />
    );
  }

  if (!user) {
    const mode = new URLSearchParams(location.search).get("mode") === "signup" ? "signup" : "signin";
    return <AuthScreen key={mode} initialMode={mode} onBack={() => navigate("/")} />;
  }

  return (
    <>
      <SimpleModeRedirect />
      <MasterPasswordGuard>
        <Routes>
          {/* Signed in while on the auth page: continue to the summary */}
          <Route path="auth" element={<Navigate to={SUMMARY_PATH} replace />} />
          <Route path="/" element={<AppLayout />}>

          <Route path="simple" element={<Navigate to="spending" replace />} />
          <Route path="simple/spending" element={<SimpleModePage />} />
          <Route path="simple/income" element={<SimpleIncomePage />} />
          <Route path="simple/summary" element={<SimpleSummaryPage />} />
          <Route path="simple/budget" element={<SimpleBudgetPage />} />
          <Route path="simple/credit-card" element={<CreditCardPage />} />
          <Route path="simple/accounts" element={<SimpleAccountsPage />} />
          <Route path="simple/bills" element={<SimpleBillsPage />} />
          <Route path="simple/investments" element={<SimpleInvestmentsPage />} />

          {/* Old URLs → new ones, so bookmarks keep working */}
          {/* Old URLs that now lead to the summary */}
          <Route path="home" element={<Navigate to={SUMMARY_PATH} replace />} />
          <Route path="dashboard" element={<Navigate to={SUMMARY_PATH} replace />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        </Routes>
      </MasterPasswordGuard>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
