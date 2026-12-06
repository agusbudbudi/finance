import { NavLink, useNavigate } from "react-router-dom";
import { ChevronLeft, X, ShieldCheck, Zap } from "lucide-react";
import {
  BriefcaseIcon,
  CalendarBoltIcon,
  CardIcon,
  ChecklistIcon,
  GrowthIcon,
  IncomeIcon,
  NavIconProps,
  OverviewIcon,
  PieIcon,
  ReceiptIcon,
  StatementUploadIcon,
  TargetIcon,
  WalletIcon,
} from "./navIcons";
import { useUIStore } from "../../stores/useUIStore";
import { ComponentType, useEffect, useState } from "react";

const DESKTOP_QUERY = "(min-width: 1024px)"; // Tailwind lg
const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return isDesktop;
};

type NavItem = { name: string; to: string; icon: ComponentType<NavIconProps> };
type NavGroup = { label: string; items: NavItem[] };

const fullNavigation: NavGroup[] = [
  {
    label: "Overview & cashflow",
    items: [
      { name: "Home", to: "/home", icon: OverviewIcon },
      { name: "Spending", to: "/spending", icon: ReceiptIcon },
      { name: "Income", to: "/income", icon: BriefcaseIcon },
    ],
  },
  {
    label: "Planning",
    items: [
      { name: "Budget", to: "/budget", icon: ChecklistIcon },
      { name: "Bills", to: "/bills", icon: CalendarBoltIcon },
    ],
  },
  {
    label: "Accounts & wealth",
    items: [
      { name: "Accounts", to: "/accounts", icon: WalletIcon },
      { name: "Credit Card", to: "/credit-card", icon: CardIcon },
      { name: "Investments", to: "/investments", icon: GrowthIcon },
    ],
  },
];

const simpleNavigation: NavGroup[] = [
  {
    label: "Overview & cashflow",
    items: [
      { name: "Summary", to: "/simple/summary", icon: PieIcon },
      { name: "Spending", to: "/simple/spending", icon: ReceiptIcon },
      { name: "Income", to: "/simple/income", icon: IncomeIcon },
    ],
  },
  {
    label: "Planning",
    items: [
      { name: "Budget", to: "/simple/budget", icon: TargetIcon },
      { name: "Bills", to: "/simple/bills", icon: CalendarBoltIcon },
    ],
  },
  {
    label: "Accounts & wealth",
    items: [
      { name: "Accounts", to: "/simple/accounts", icon: WalletIcon },
      { name: "Credit Card", to: "/simple/credit-card", icon: CardIcon },
      { name: "Investments", to: "/simple/investments", icon: GrowthIcon },
    ],
  },
];

export const Sidebar = () => {
  const navigate = useNavigate();
  const { isSidebarOpen, isSidebarCollapsed, toggleSidebarCollapse, setSidebarOpen, isSimpleMode, toggleSimpleMode, openImport } =
    useUIStore();
  // "Collapsed" is a desktop preference; the mobile drawer always shows full labels.
  const isDesktop = useIsDesktop();
  const collapsed = isSidebarCollapsed && isDesktop;

  const handleToggleMode = () => {
    toggleSimpleMode();
    navigate(isSimpleMode ? "/home" : "/simple/spending");
  };

  const groups = isSimpleMode ? simpleNavigation : fullNavigation;

  const rowClass = (active: boolean, tone: "default" | "danger" = "default") =>
    `group flex w-full items-center rounded-lg text-sm transition-colors ${
      collapsed ? "h-10 w-10 justify-center mx-auto" : "h-10 gap-3 px-3"
    } ${
      active
        ? "bg-primary-50 font-semibold text-primary-600 dark:bg-gray-900 dark:text-white"
        : tone === "danger"
          ? "font-medium text-gray-500 hover:bg-rose-50 hover:text-rose-600 dark:text-gray-400 dark:hover:bg-rose-900/20"
          : "font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-900/60 dark:hover:text-white"
    }`;

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-[60] flex w-full flex-col border-r border-gray-100 bg-white transition-all duration-300 ease-in-out lg:static lg:z-auto dark:border-gray-800 dark:bg-gray-950
      ${isSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
      ${collapsed ? "lg:w-[72px]" : "lg:w-60"}`}
    >
      {/* Brand */}
      <div className={`relative flex h-14 shrink-0 items-center ${collapsed ? "justify-center px-3" : "px-4"}`}>
        <div className="flex items-center gap-2.5">
          <img src="/finance-logo.png" alt="Fidom" className="h-7 w-7 shrink-0 object-contain" />
          {!collapsed && (
            <div className="flex flex-col leading-none">
              <span className="whitespace-nowrap text-[15px] font-bold tracking-tight text-gray-900 dark:text-white">
                Fidom
              </span>
              <span className="mt-0.5 whitespace-nowrap text-[11px] text-gray-400">Personal Finance</span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
          className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 lg:hidden dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={toggleSidebarCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-4 z-10 hidden h-6 w-6 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-400 hover:text-gray-900 lg:flex dark:border-gray-700 dark:bg-gray-900 dark:hover:text-white"
        >
          <ChevronLeft className={`h-3.5 w-3.5 transition-transform ${collapsed ? "rotate-180" : ""}`} />
        </button>
      </div>

      {/* Main navigation */}
      <nav aria-label="Main" className={`flex-1 overflow-y-auto pt-3 pb-3 ${collapsed ? "px-2" : "px-3"}`}>
        {isSimpleMode && (
          <div className={`mb-4 ${collapsed ? "flex justify-center" : ""}`}>
            <button
              type="button"
              onClick={openImport}
              title={collapsed ? "Upload statement" : undefined}
              aria-label="Upload statement"
              className={`group flex items-center justify-center rounded-lg bg-primary-600 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900 ${
                collapsed ? "h-10 w-10" : "h-10 w-full gap-2 px-3"
              }`}
            >
              <StatementUploadIcon className="h-5 w-5" knockoutClassName="stroke-primary-600 transition-colors group-hover:stroke-primary-700" />
              {!collapsed && <span>Upload statement</span>}
            </button>
          </div>
        )}
        {groups.map((group, groupIdx) => (
          <div key={group.label} className={groupIdx > 0 ? (collapsed ? "mt-2 border-t border-gray-100 pt-2 dark:border-gray-800" : "mt-4") : ""}>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[11px] font-medium text-gray-400">
                {group.label}
              </p>
            )}
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/simple/spending" || item.to === "/home"}
                    title={collapsed ? item.name : undefined}
                    className={({ isActive }) => rowClass(isActive)}
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon active={isActive} className={`h-5 w-5 ${isActive ? "dark:text-primary-400" : ""}`} />
                        {!collapsed && <span className="truncate">{item.name}</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className={`flex shrink-0 flex-col gap-2 border-t border-gray-100 py-3 dark:border-gray-800 ${collapsed ? "px-2" : "px-3"}`}>
        {!collapsed ? (
          <div className="flex items-start gap-2.5 rounded-lg bg-gray-50 px-3 py-2.5 dark:bg-gray-800/60">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-gray-900 dark:text-white">Sync active</p>
              <p className="text-[11px] leading-snug text-gray-500 dark:text-gray-400">
                Data is end-to-end encrypted and synced to the cloud.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex h-10 w-10 items-center justify-center mx-auto" title="Sync active, end-to-end encrypted">
            <ShieldCheck className="h-[18px] w-[18px] text-emerald-500" />
          </div>
        )}

        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            role="switch"
            aria-checked={isSimpleMode}
            onClick={handleToggleMode}
            title={collapsed ? `Simple mode: ${isSimpleMode ? "on" : "off"}` : undefined}
            className={rowClass(false)}
          >
            <Zap className={`h-[18px] w-[18px] shrink-0 ${isSimpleMode ? "fill-amber-400 text-amber-500" : ""}`} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">Simple mode</span>
                <span
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                    isSimpleMode ? "bg-primary-500" : "bg-gray-200 dark:bg-gray-700"
                  }`}
                  aria-hidden="true"
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${
                      isSimpleMode ? "left-[18px]" : "left-0.5"
                    }`}
                  />
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
};
