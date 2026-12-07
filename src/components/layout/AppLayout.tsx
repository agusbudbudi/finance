import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { useUIStore } from "../../stores/useUIStore";
import { useEffect } from "react";
import { Toaster } from "../common/Toast";
import { ConfirmDialogHost } from "../common/ConfirmDialog";
import { ImportHost } from "../simple-mode/ImportHost";
import { QuickLogHost } from "../simple-mode/QuickLogHost";

export const AppLayout = () => {
  const location = useLocation();
  const { isSidebarOpen, setSidebarOpen } = useUIStore();

  // Close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, setSidebarOpen]);

  return (
    <div className="flex h-[100dvh] bg-gray-50 dark:bg-gray-950 font-sans overflow-hidden">
      {/* Sidebar - Desktop & Mobile */}
      <Sidebar />

      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 z-[55] bg-black/40 lg:hidden transition-opacity duration-300"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col overflow-hidden relative dark:bg-gray-900">
        <Header />
        <main className="flex-1 overflow-y-auto p-4 md:p-5">
          <Outlet />
        </main>
        <Toaster />
        <ConfirmDialogHost />
        <ImportHost />
        <QuickLogHost />
      </div>
    </div>
  );
};
