import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { Dashboard } from "./pages/Dashboard";
import { MonthlyPlanner } from "./pages/MonthlyPlanner";
import { CreditCardPage } from "./pages/CreditCardPage";
import { InvestmentPage } from "./pages/InvestmentPage";
import { FreelancePage } from "./pages/FreelancePage";
import { ExpensePage } from "./pages/ExpensePage";
import { BucketPortfolioPage } from "./pages/BucketPortfolioPage";
import { RecurringPage } from "./pages/RecurringPage";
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
import { useAuthStore } from "./stores/useAuthStore";
import { useUIStore } from "./stores/useUIStore";
import { useEffect } from "react";
import "./index.css";

function SimpleModeRedirect() {
  const navigate = useNavigate();
  const location = useLocation();
  const isSimpleMode = useUIStore((state) => state.isSimpleMode);

  useEffect(() => {
    const publicPaths = ["/settings", "/auth"]; // Paths allowed in both modes
    const isPublicPath = publicPaths.some(path => location.pathname.startsWith(path));

    if (isPublicPath) return;

    if (isSimpleMode && !location.pathname.startsWith("/simple")) {
      navigate("/simple/spending", { replace: true });
    } else if (!isSimpleMode && location.pathname.startsWith("/simple")) {
      navigate("/home", { replace: true });
    }
  }, [isSimpleMode, location.pathname, navigate]);

  return null;
}

function App() {
  const { user } = useAuthStore();

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <BrowserRouter>
      <SimpleModeRedirect />
      <MasterPasswordGuard>
        <Routes>
          <Route path="/" element={<AppLayout />}>
          <Route index element={<Navigate to="home" replace />} />
          <Route path="home" element={<Dashboard />} />
          <Route path="accounts" element={<BucketPortfolioPage />} />
          <Route path="credit-card" element={<CreditCardPage />} />
          <Route path="income" element={<FreelancePage />} />
          <Route path="budget" element={<MonthlyPlanner />} />
          <Route path="spending" element={<ExpensePage />} />
          <Route path="bills" element={<RecurringPage />} />
          <Route path="investments" element={<InvestmentPage />} />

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
          <Route path="dashboard" element={<Navigate to="/home" replace />} />
          <Route path="buckets" element={<Navigate to="/accounts" replace />} />
          <Route path="freelance" element={<Navigate to="/income" replace />} />
          <Route path="planner" element={<Navigate to="/budget" replace />} />
          <Route path="expense" element={<Navigate to="/spending" replace />} />
          <Route path="recurring" element={<Navigate to="/bills" replace />} />
          <Route path="investment" element={<Navigate to="/investments" replace />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        </Routes>
      </MasterPasswordGuard>
    </BrowserRouter>
  );
}

export default App;
